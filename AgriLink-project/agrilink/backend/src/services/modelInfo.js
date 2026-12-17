// How good is the forecast? Replays baseline-v0 over the stored prices and compares it with what
// actually happened. "Naive" assumes the price simply stays where it was.
import { Commodity, MandiPrice, PriceForecast } from '../models/index.js'
import { baselineForecast } from './forecast.js'

const MIN_HISTORY = 14
const HORIZON = 7
const pct = (errors) => (errors.length ? Math.round((errors.reduce((a, b) => a + b, 0) / errors.length) * 10000) / 100 : null)

// series: [{ date, modalPrice }] oldest first. Returns fractional errors for every replayed day.
export function backtest(series) {
  const model = []
  const naive = []
  for (let end = MIN_HISTORY; end + HORIZON <= series.length; end++) {
    const known = series.slice(0, end)
    const last = known[end - 1].modalPrice
    baselineForecast(known).forEach((day, i) => {
      const actual = series[end + i].modalPrice
      model.push(Math.abs(day.modal - actual) / actual)
      naive.push(Math.abs(last - actual) / actual)
    })
  }
  return { model, naive }
}

export async function modelInfo() {
  const [commodities, rows, newest] = await Promise.all([
    Commodity.find().sort({ nameEn: 1 }).lean(),
    MandiPrice.find().sort({ mandiId: 1, commodityId: 1, date: 1 }).select('-_id mandiId commodityId date modalPrice').lean(),
    PriceForecast.findOne().sort({ generatedAt: -1 }).lean(),
  ])

  const series = new Map()
  for (const row of rows) {
    const key = `${row.commodityId}|${row.mandiId}`
    if (!series.has(key)) series.set(key, [])
    series.get(key).push(row)
  }

  const all = { model: [], naive: [] }
  const byCommodity = commodities.map((commodity) => {
    const errors = { model: [], naive: [] }
    for (const [key, values] of series) {
      if (!key.startsWith(`${commodity._id}|`)) continue
      const result = backtest(values)
      errors.model.push(...result.model)
      errors.naive.push(...result.naive)
    }
    for (const kind of ['model', 'naive']) for (const e of errors[kind]) all[kind].push(e)
    return { commodity: commodity.slug, nameEn: commodity.nameEn, mape: pct(errors.model), naiveMape: pct(errors.naive) }
  })

  return {
    name: 'Baseline (7 day moving average + 14 day trend)',
    version: 'baseline-v0',
    mape: pct(all.model),
    naiveMape: pct(all.naive),
    horizonDays: HORIZON,
    byCommodity,
    lastRunAt: newest?.generatedAt ?? null, // when a forecast was last computed
  }
}
