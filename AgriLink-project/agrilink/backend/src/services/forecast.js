// getForecast() is the only door to forecasts, used by the app and mandi ranking
import { env } from '../config/env.js'
import { Commodity, Mandi, MandiPrice, PriceForecast } from '../models/index.js'
import { mlRequest, hasMetrics } from './mlClient.js'
import { ApiError } from '../utils/ApiError.js'
import { ADVICE_NOTE, MAX_BRIDGED_DAYS, adviceAllowed, baselineForecast, measureBaseline } from './baseline.js'

export { baselineForecast } from './baseline.js'

const HOLD_ABOVE_PCT = 3 // same threshold as the dashboard

export const MIN_LIVE_DAYS = 7
export const FORECAST_WAIT = 'Forecast available after 7 days of live data'
const DAY = 24 * 60 * 60 * 1000

// How many days the newest unbroken run of real prices covers. The `source` field marks each row:
// "agmarknet" is real, "seed" is sample, "interpolated" counts only as a short bridge between real rows.
// series: [{ date, source }], oldest first
export function liveDays(series) {
  let days = 0
  let bridged = 0
  let later = null
  for (let i = series.length - 1; i >= 0; i--) {
    const { date, source } = series[i]
    if (later && later - date !== DAY) break
    later = date
    if (source === 'agmarknet') {
      days += bridged + 1
      bridged = 0
    } else if (source === 'interpolated' && days && bridged < MAX_BRIDGED_DAYS) bridged++
    else break
  }
  return days
}

async function fromMlService(commodityId, mandiId, series) {
  const [crop, market] = await Promise.all([
    Commodity.findById(commodityId).select('slug').lean(),
    Mandi.findById(mandiId).select('nameEn').lean(),
  ])
  if (!crop || !market) return null
  const prices = series.slice(-30).map(({ date, modalPrice, source }) => ({
    date: date.toISOString().slice(0, 10), modalPrice, source,
  }))
  const result = await mlRequest('/forecast', {
    commodity: crop.slug, mandi: market.nameEn, series: prices,
  })
  if (!result || !hasMetrics(result.metrics) || result.modelVersion !== result.metrics.version ||
      !result.modelVersion || result.modelVersion === 'baseline-v0' || !Array.isArray(result.days) ||
      result.days.length !== 7) return null
  const anchor = series.at(-1).date.getTime()
  if (!result.days.every((day, index) => day &&
      Date.parse(day.date) === anchor + DAY * (index + 1) &&
      [day.lo, day.modal, day.hi].every(Number.isSafeInteger) &&
      day.modal > 0 && day.lo > 0 && day.lo <= day.hi)) return null
  return { ...result, generatedAt: new Date() }
}

// baseline: the measured { mape, naiveMape }, passed in by callers that ask for many series
export async function getForecast(commodityId, mandiId, baseline) {
  const series = await MandiPrice.find({ commodityId, mandiId })
    .sort({ date: -1 })
    .limit(60)
    .select('-_id date modalPrice source')
    .lean()
  series.reverse()
  if (!series.length) throw new ApiError(404, 'NO_PRICE_DATA', 'No prices to forecast from')

  const base = series[series.length - 1]
  const real = liveDays(series)
  if (real < MIN_LIVE_DAYS) {
    // No numbers and no hold/sell advice from sample prices
    return {
      available: false,
      note: FORECAST_WAIT,
      liveDays: real,
      modelVersion: 'baseline-v0',
      generatedAt: null,
      base: { date: base.date, modal: base.modalPrice },
      days: [],
      changePct: null,
      trend: null,
      advice: false,
    }
  }
  // Only the real run: older sample prices would distort the trend
  const live = series.slice(-real)
  const key = { mandiId, commodityId, forecastDate: base.date }
  // A fallback cache never prevents a recovered ML service from serving fresh forecasts.
  let saved = env.ML_ENABLED && real >= 30 ? await fromMlService(commodityId, mandiId, live) : null
  if (saved) saved.days = saved.days.map((day) => ({ ...day, date: new Date(day.date) }))
  if (!saved) {
    const fallbackKey = { ...key, modelVersion: 'baseline-v0' }
    saved = await PriceForecast.findOne(fallbackKey).lean()
    if (!saved) {
      saved = await PriceForecast.findOneAndUpdate(fallbackKey, {
        days: baselineForecast(live), generatedAt: new Date(),
      }, { upsert: true, returnDocument: 'after' }).lean()
    }
  }

  const changePct = Math.round(((saved.days.at(-1).modal - base.modalPrice) / base.modalPrice) * 10000) / 100
  // An ML forecast is judged on the figures the ML service sends with it
  const advice = adviceAllowed(saved.modelVersion === 'baseline-v0' ? (baseline ?? (await measureBaseline())) : saved.metrics)
  return {
    available: true,
    liveDays: real,
    modelVersion: saved.modelVersion,
    generatedAt: saved.generatedAt,
    base: { date: base.date, modal: base.modalPrice },
    days: saved.days,
    changePct,
    advice,
    ...(!advice && { adviceNote: ADVICE_NOTE }),
    trend: advice ? (changePct > HOLD_ABOVE_PCT ? 'hold' : 'sell') : null,
  }
}
