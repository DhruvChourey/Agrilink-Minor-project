// The placeholder forecast (baseline-v0), how accurate it is, and whether that earns sell/hold advice
import { env } from '../config/env.js'
import { MandiPrice } from '../models/index.js'
import { addDays } from '../utils/dates.js'

const HORIZON = 7
const TREND_DAYS = 14
const AVERAGE_DAYS = 7
const MIN_HISTORY = 14
export const MAX_BRIDGED_DAYS = 2 // a weekend or holiday, filled in between two real prices
const DAY = 24 * 60 * 60 * 1000

export const ADVICE_NOTE = 'No sell or hold advice yet: the forecast does not beat "price stays the same"'

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length
export const pct = (errors) => (errors.length ? Math.round(mean(errors) * 10000) / 100 : null)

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

// Unbroken runs of days without sample prices, so nothing is replayed across a gap
function realRuns(series) {
  const runs = []
  let run = []
  let filled = 0
  for (const row of series) {
    filled = row.source === 'interpolated' ? filled + 1 : 0
    const usable = (row.source === 'agmarknet' || row.source === 'interpolated') && filled <= MAX_BRIDGED_DAYS
    if (!usable || (run.length && row.date - run.at(-1).date !== DAY)) {
      runs.push(run)
      run = []
    }
    if (usable) run.push(row)
  }
  return [...runs, run]
}

// Replays baseline-v0 and compares it with what happened. "Naive" assumes the price stays where it
// was. Both start from a real price and are scored on real prices only; sample rows are left out.
// series: [{ date, modalPrice, source }] oldest first. Returns fractional errors.
export function backtest(series) {
  const model = []
  const naive = []
  for (const run of realRuns(series)) {
    for (let end = MIN_HISTORY; end + HORIZON <= run.length; end++) {
      const known = run.slice(0, end)
      const last = known[end - 1]
      if (last.source !== 'agmarknet') continue
      baselineForecast(known).forEach((day, i) => {
        const actual = run[end + i]
        if (actual.source !== 'agmarknet') return
        model.push(Math.abs(day.modal - actual.modalPrice) / actual.modalPrice)
        naive.push(Math.abs(last.modalPrice - actual.modalPrice) / actual.modalPrice)
      })
    }
  }
  return { model, naive }
}

// Errors of every mandi and crop, keyed "commodityId|mandiId"
export async function replayAll() {
  const rows = await MandiPrice.find().sort({ mandiId: 1, commodityId: 1, date: 1 }).select('-_id mandiId commodityId date modalPrice source').lean()
  const series = new Map()
  for (const row of rows) {
    const key = `${row.commodityId}|${row.mandiId}`
    if (!series.has(key)) series.set(key, [])
    series.get(key).push(row)
  }
  return new Map([...series].map(([key, values]) => [key, backtest(values)]))
}

export function overall(results) {
  const errors = [...results]
  return { mape: pct(errors.flatMap((r) => r.model)), naiveMape: pct(errors.flatMap((r) => r.naive)) }
}

export const measureBaseline = async () => overall((await replayAll()).values())

// Advice needs a model that is better than naive by more than ADVICE_MIN_GAIN percentage points
export const adviceAllowed = ({ mape, naiveMape } = {}) => mape != null && naiveMape != null && naiveMape - mape > env.ADVICE_MIN_GAIN
