// getForecast() is the only door to forecasts, so the ML service can replace the baseline later
import { env } from '../config/env.js'
import { MandiPrice, PriceForecast } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { addDays } from '../utils/dates.js'

const HORIZON = 7
const TREND_DAYS = 14
const AVERAGE_DAYS = 7
const HOLD_ABOVE_PCT = 3 // same threshold as the dashboard

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length

// Least-squares slope per step
function slope(values) {
  const mx = (values.length - 1) / 2
  const my = mean(values)
  let top = 0
  let bottom = 0
  values.forEach((y, x) => {
    top += (x - mx) * (y - my)
    bottom += (x - mx) ** 2
  })
  return bottom ? top / bottom : 0
}

// baseline-v0: 7 day moving average, carried along the 14 day trend, with a band from daily volatility.
// series: [{ date, modalPrice }], oldest first
export function baselineForecast(series) {
  const values = series.slice(-TREND_DAYS).map((p) => p.modalPrice)
  const tail = values.slice(-AVERAGE_DAYS)
  const level = mean(tail)
  const lag = (tail.length - 1) / 2 // the average describes the middle of its window
  const perDay = slope(values)
  const changes = values.slice(1).map((v, i) => v - values[i])
  const volatility = changes.length ? Math.sqrt(mean(changes.map((c) => (c - mean(changes)) ** 2))) : 0
  const last = series[series.length - 1].date

  return Array.from({ length: HORIZON }, (_, i) => {
    const step = i + 1
    const modal = Math.max(1, Math.round(level + perDay * (lag + step)))
    const band = Math.max(1.28 * volatility * Math.sqrt(step), modal * 0.01)
    return { date: addDays(last, step), modal, lo: Math.max(1, Math.round(modal - band)), hi: Math.round(modal + band) }
  })
}

async function fromMlService(commodityId, mandiId, series) {
  try {
    const res = await fetch(`${env.ML_SERVICE_URL}/forecast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ commodityId, mandiId, series }),
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) throw new Error(`status ${res.status}`)
    const { days, modelVersion, metrics } = await res.json()
    return { days, modelVersion, metrics }
  } catch (err) {
    console.error(`ML forecast failed, using the baseline: ${err.message}`)
    return null
  }
}

export async function getForecast(commodityId, mandiId) {
  const series = await MandiPrice.find({ commodityId, mandiId })
    .sort({ date: -1 })
    .limit(60)
    .select('-_id date modalPrice')
    .lean()
  series.reverse()
  if (series.length < 2) throw new ApiError(404, 'NO_PRICE_DATA', 'Not enough prices to forecast')

  const base = series[series.length - 1]
  const key = { mandiId, commodityId, forecastDate: base.date }
  // Reused until the next sync deletes it
  let saved = await PriceForecast.findOne(key).lean()
  if (!saved) {
    const made = (env.ML_ENABLED && (await fromMlService(commodityId, mandiId, series))) || {
      days: baselineForecast(series),
      modelVersion: 'baseline-v0',
    }
    saved = await PriceForecast.findOneAndUpdate(key, { ...made, generatedAt: new Date() }, { upsert: true, returnDocument: 'after' }).lean()
  }

  const changePct = Math.round(((saved.days.at(-1).modal - base.modalPrice) / base.modalPrice) * 10000) / 100
  return {
    modelVersion: saved.modelVersion,
    generatedAt: saved.generatedAt,
    base: { date: base.date, modal: base.modalPrice },
    days: saved.days,
    changePct,
    trend: changePct > HOLD_ABOVE_PCT ? 'hold' : 'sell',
  }
}
