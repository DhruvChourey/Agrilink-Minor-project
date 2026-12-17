// Loads past days from data.gov.in into mandiprices, and saves what it fetched for the ML model.
// Run: npm run backfill            (the 90 days up to yesterday)
//      npm run backfill -- 30      (another number of days)
// Every collection is copied to backups/ before anything is written.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { MODELS, Commodity, Mandi, MandiPrice, PriceForecast } from '../src/models/index.js'
import { AGMARKNET_NAMES, fetchDay, normalise } from '../src/services/agmarknet.js'
import { interpolate } from '../src/services/priceSync.js'
import { addDays, istDay } from '../src/utils/dates.js'

const MAX_FILL = 2 // missing days in a row that are still interpolated
const PAUSE_MS = 1500
const DAY = 24 * 60 * 60 * 1000
const root = fileURLToPath(new URL('../', import.meta.url))
const iso = (date) => date.toISOString().slice(0, 10)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Interpolated days between real prices that are close enough. rows: one mandi and crop
export function fillShortGaps(rows) {
  const sorted = [...rows].sort((a, b) => a.date - b.date)
  return sorted.slice(1).flatMap((after, i) => {
    const before = sorted[i]
    return (after.date - before.date) / DAY <= MAX_FILL + 1 ? interpolate(before, after) : []
  })
}

// Replaces whatever is stored for the same dates. Days with no real price are left as they are
export async function savePrices(commodityId, mandiId, fetched) {
  const pair = { commodityId, mandiId }
  const known = await MandiPrice.find({ ...pair, source: 'agmarknet' }).lean()
  const real = new Map(known.map((r) => [iso(r.date), r])) // includes days from the daily sync
  for (const row of fetched) real.set(iso(row.date), row)

  const set = (date, { minPrice, maxPrice, modalPrice }, filled) => ({
    updateOne: {
      filter: { ...pair, date },
      update: { $set: { minPrice, maxPrice, modalPrice, filled, source: filled ? 'interpolated' : 'agmarknet' } },
      upsert: true,
    },
  })
  const gaps = fillShortGaps([...real.values()])
  const writes = [...fetched.map((r) => set(r.date, r, false)), ...gaps.map((r) => set(r.date, r, true))]
  if (writes.length) {
    await MandiPrice.bulkWrite(writes)
    await PriceForecast.deleteMany(pair) // worked out again from the new prices
  }
  return { real: fetched.length, filled: gaps.length }
}

async function backup() {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const dir = path.join(root, 'backups', `before-backfill-${stamp}`)
  fs.mkdirSync(dir, { recursive: true })
  for (const Model of MODELS) {
    const docs = await Model.collection.find().toArray()
    const file = path.join(dir, `${Model.collection.name}.json`)
    fs.writeFileSync(file, mongoose.mongo.BSON.EJSON.stringify(docs, { relaxed: false }))
    console.log(`  backed up ${Model.collection.name.padEnd(15)} ${docs.length}`)
  }
  return dir
}

async function fetchWithRetry(apiKey, date) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchDay(apiKey, date)
    } catch (err) {
      if (attempt === 5) throw new Error(`${iso(date)}: ${err.message}`)
      console.log(`  ${iso(date)}: ${err.message}, trying again`)
      await sleep(5000 * 2 ** (attempt - 1))
    }
  }
}

const cell = (value) => (/[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value))

function writeCsv(records) {
  const file = path.join(root, 'data', 'agmarknet_history.csv')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const withArrivals = records.some((r) => r.arrivals !== undefined)
  const head = ['date', 'mandi', 'commodity', 'min', 'max', 'modal', ...(withArrivals ? ['arrivals'] : []), 'district', 'variety', 'grade']
  const lines = records.map((r) =>
    [r.arrival_date.split('/').reverse().join('-'), r.market, r.commodity, r.min_price, r.max_price, r.modal_price, ...(withArrivals ? [r.arrivals ?? ''] : []), r.district, r.variety, r.grade]
      .map(cell)
      .join(','),
  )
  fs.writeFileSync(file, `${head.join(',')}\n${lines.join('\n')}\n`)
  return { file, rows: lines.length, withArrivals }
}

async function backfill(days) {
  const { env } = await import('../src/config/env.js')
  const { connectDb, disconnectDb } = await import('../src/db.js')
  if (!env.DATA_GOV_API_KEY) throw new Error('DATA_GOV_API_KEY is empty in backend/.env')
  if (!(days >= 1 && days <= 365)) throw new Error('days must be between 1 and 365')

  await connectDb(env.MONGODB_URI)
  try {
    console.log(`Backup: ${await backup()}`)

    // Fetch everything first, so a failure leaves the database untouched
    const to = addDays(istDay(), -1)
    const records = []
    const empty = []
    for (let i = days - 1; i >= 0; i--) {
      const date = addDays(to, -i)
      const rows = await fetchWithRetry(env.DATA_GOV_API_KEY, date)
      for (const row of rows) records.push(row)
      if (!rows.length) empty.push(iso(date))
      if (i % 15 === 0) console.log(`  fetched up to ${iso(date)} (${records.length} rows)`)
      if (i) await sleep(PAUSE_MS)
    }
    console.log(`Fetched ${records.length} rows for ${days} days, ${iso(addDays(to, 1 - days))} to ${iso(to)}`)
    console.log(`Days the source has nothing for: ${empty.join(', ') || 'none'}`)
    const csv = writeCsv(records)
    console.log(`CSV: ${csv.file} (${csv.rows} rows${csv.withArrivals ? '' : ', the source has no arrivals'})`)

    const mandis = await Mandi.find({ active: true }).lean()
    const slugs = mandis.map((m) => m.slug)
    for (const commodity of await Commodity.find().lean()) {
      const name = (AGMARKNET_NAMES[commodity.slug] ?? commodity.nameEn).toLowerCase()
      const rows = normalise(records.filter((r) => r.commodity.toLowerCase() === name), slugs)
      for (const mandi of mandis) {
        await savePrices(commodity._id, mandi._id, rows.filter((r) => r.mandi === mandi.slug))
      }
      console.log(`Saved ${commodity.slug}: ${rows.length} mandi days`)
    }
  } finally {
    await disconnectDb()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  backfill(Number(process.argv[2] ?? 90)).catch((err) => {
    console.error(`Backfill failed: ${err.message}`)
    process.exitCode = 1
  })
}
