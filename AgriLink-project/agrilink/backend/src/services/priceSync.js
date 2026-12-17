import { env } from '../config/env.js'
import { Commodity, Mandi, MandiPrice, PriceForecast } from '../models/index.js'
import { addDays } from '../utils/dates.js'
import { AGMARKNET_NAMES, fetchRecords, normalise } from './agmarknet.js'
import { checkAlerts } from './alerts.js'

const MAX_GAP_DAYS = 14

// Straight-line values for the days missing between two known prices
export function interpolate(before, after) {
  const gap = Math.round((after.date - before.date) / 86400000)
  if (gap < 2 || gap > MAX_GAP_DAYS) return []
  return Array.from({ length: gap - 1 }, (_, i) => {
    const at = (key) => Math.round(before[key] + ((after[key] - before[key]) * (i + 1)) / gap)
    return { date: addDays(before.date, i + 1), minPrice: at('minPrice'), maxPrice: at('maxPrice'), modalPrice: at('modalPrice'), filled: true, source: 'interpolated' }
  })
}

export async function savePrice(commodityId, mandiId, { date, minPrice, maxPrice, modalPrice }) {
  const pair = { commodityId, mandiId }
  const before = await MandiPrice.findOne({ ...pair, date: { $lt: date } }).sort({ date: -1 }).lean()
  await MandiPrice.updateOne({ ...pair, date }, { minPrice, maxPrice, modalPrice, filled: false, source: 'agmarknet' }, { upsert: true })

  const gaps = before ? interpolate(before, { date, minPrice, maxPrice, modalPrice }) : []
  for (const { date: day, ...values } of gaps) {
    // $setOnInsert: never overwrite a day that already has a price
    await MandiPrice.updateOne({ ...pair, date: day }, { $setOnInsert: values }, { upsert: true })
  }
  await PriceForecast.deleteMany(pair)
  return gaps.length
}

async function fetchAll() {
  const mandis = await Mandi.find({ active: true }).lean()
  const mandiId = Object.fromEntries(mandis.map((m) => [m.slug, m._id]))
  const result = { saved: 0, filled: 0, errors: [] }
  const pairs = new Set()

  for (const commodity of await Commodity.find().lean()) {
    try {
      const name = AGMARKNET_NAMES[commodity.slug] ?? commodity.nameEn
      for (const row of normalise(await fetchRecords(env.DATA_GOV_API_KEY, name), Object.keys(mandiId))) {
        result.filled += await savePrice(commodity._id, mandiId[row.mandi], row)
        result.saved++
        pairs.add(`${row.mandi}|${commodity.slug}`)
      }
    } catch (err) {
      // One crop failing must not stop the others
      result.errors.push(`${commodity.slug}: ${err.message}`)
    }
  }
  return { ...result, pairsUpdated: pairs.size }
}

let running = false
let lastRun = null

// Cleared by a server restart
export const lastSync = () => lastRun

export async function runPriceSync(now = new Date()) {
  if (running) return { skipped: true, reason: 'A sync is already running' }
  running = true
  try {
    const result = env.DATA_GOV_API_KEY
      ? { skipped: false, ...(await fetchAll()) }
      : { skipped: true, reason: 'DATA_GOV_API_KEY is empty' }
    // Alerts are checked against whatever prices are stored, at most once a day each
    const done = { ...result, alertsSent: await checkAlerts(now) }
    lastRun = { at: now, ...done }
    return done
  } finally {
    running = false
  }
}
