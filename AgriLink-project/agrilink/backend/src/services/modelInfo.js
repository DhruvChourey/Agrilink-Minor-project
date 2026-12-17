// How good is the forecast? Measured on real prices only, see baseline.js
import { Commodity, PriceForecast } from '../models/index.js'
import { adviceAllowed, overall, replayAll } from './baseline.js'

export { backtest } from './baseline.js'

export async function modelInfo() {
  const [commodities, results, newest] = await Promise.all([
    Commodity.find().sort({ nameEn: 1 }).lean(),
    replayAll(),
    PriceForecast.findOne().sort({ generatedAt: -1 }).lean(),
  ])

  const byCommodity = commodities.map((commodity) => ({
    commodity: commodity.slug,
    nameEn: commodity.nameEn,
    ...overall([...results].filter(([key]) => key.startsWith(`${commodity._id}|`)).map(([, errors]) => errors)),
  }))
  const all = overall(results.values())

  return {
    name: 'Baseline (7 day moving average + 14 day trend)',
    version: 'baseline-v0',
    ...all,
    advice: adviceAllowed(all), // whether sell/hold advice is switched on
    horizonDays: 7,
    byCommodity,
    lastRunAt: newest?.generatedAt ?? null, // when a forecast was last computed
  }
}
