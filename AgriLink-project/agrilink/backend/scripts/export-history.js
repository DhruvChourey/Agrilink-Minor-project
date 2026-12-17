// Saves up to 2 years of Madhya Pradesh prices for our crops (every market) to
// data/agmarknet_history_long.csv, for the ML model. The database is not touched.
// Run: npm run export-history      Stop it whenever you like; running it again carries on.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AGMARKNET_NAMES, fetchDay } from '../src/services/agmarknet.js'
import { addDays, istDay } from '../src/utils/dates.js'

const DAYS = 730
const PAUSE_MS = 1500
const ATTEMPTS = 10 // waits grow to 5 minutes, so a short outage is sat out
export const HEADER = 'date,mandi,commodity,min,max,modal,district,variety,grade'
const root = fileURLToPath(new URL('../', import.meta.url))
const FILE = path.join(root, 'data', 'agmarknet_history_long.csv')
const iso = (date) => date.toISOString().slice(0, 10)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const cell = (value) => (/[",\n]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value))
export const csvLine = (r) =>
  [r.arrival_date.split('/').reverse().join('-'), r.market, r.commodity, r.min_price, r.max_price, r.modal_price, r.district, r.variety, r.grade].map(cell).join(',')

// The last day in the file may be half written, so it is dropped and fetched again
export function resume(text) {
  const lines = text.slice(0, text.lastIndexOf('\n') + 1).split('\n').slice(1, -1)
  const last = lines.at(-1)?.slice(0, 10) ?? null
  return { keep: lines.filter((line) => line.slice(0, 10) !== last), from: last }
}

async function fetchWithRetry(apiKey, date) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetchDay(apiKey, date)
    } catch (err) {
      if (attempt === ATTEMPTS) throw new Error(`${iso(date)}: ${err.message}`)
      console.log(`${iso(date)}: ${err.message}, try ${attempt + 1} of ${ATTEMPTS}`)
      await sleep(Math.min(5000 * 2 ** (attempt - 1), 300000))
    }
  }
}

function summary(to) {
  const rows = fs.readFileSync(FILE, 'utf8').split('\n').slice(1, -1)
  const crops = Object.values(AGMARKNET_NAMES)
  const counts = {}
  const days = new Set()
  const markets = new Set()
  for (const row of rows) {
    const [, date, market, crop] = row.match(/^([^,]*),("(?:[^"]|"")*"|[^,]*),([^,]*)/)
    days.add(date)
    markets.add(market)
    counts[date.slice(0, 4)] ??= Object.fromEntries(crops.map((c) => [c, 0]))
    counts[date.slice(0, 4)][crop]++
  }
  console.log(`\n${FILE}\n${rows.length} rows, ${days.size} days with data, ${markets.size} markets, ${[...days][0]} to ${[...days].at(-1)}`)
  console.log(['year', ...crops, 'total'].join('\t'))
  for (const [year, byCrop] of Object.entries(counts)) {
    console.log([year, ...crops.map((c) => byCrop[c]), crops.reduce((sum, c) => sum + byCrop[c], 0)].join('\t'))
  }
  const missing = []
  for (let d = new Date(`${[...days][0]}T00:00:00Z`); d <= to; d = addDays(d, 1)) if (!days.has(iso(d))) missing.push(iso(d))
  console.log(`Days with nothing from the source: ${missing.length}\n${missing.join(' ')}`)
}

async function run() {
  const { env } = await import('../src/config/env.js')
  if (!env.DATA_GOV_API_KEY) throw new Error('DATA_GOV_API_KEY is empty in backend/.env')
  const names = new Set(Object.values(AGMARKNET_NAMES).map((n) => n.toLowerCase()))
  const to = addDays(istDay(), -1)

  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  const { keep, from } = resume(fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : '')
  fs.writeFileSync(`${FILE}.tmp`, [HEADER, ...keep, ''].join('\n'))
  fs.renameSync(`${FILE}.tmp`, FILE)
  let date = from ? new Date(`${from}T00:00:00Z`) : addDays(to, 1 - DAYS)
  console.log(`${from ? 'Carrying on' : 'Starting'} from ${iso(date)} to ${iso(to)}, ${keep.length} rows already saved`)

  const similar = new Set() // other spellings, in case a crop was once named differently
  for (let done = 1; date <= to; date = addDays(date, 1), done++) {
    const records = await fetchWithRetry(env.DATA_GOV_API_KEY, date)
    const ours = records.filter((r) => names.has(r.commodity.toLowerCase()))
    for (const r of records) if (/onion|tomato|potato|wheat|soy/i.test(r.commodity) && !names.has(r.commodity.toLowerCase())) similar.add(r.commodity)
    if (ours.length) fs.appendFileSync(FILE, `${ours.map(csvLine).join('\n')}\n`)
    if (done % 30 === 0) console.log(`${iso(date)} done`)
    await sleep(PAUSE_MS)
  }
  summary(to)
  console.log(`Similar crop names that were left out: ${[...similar].join(', ') || 'none'}`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  run().catch((err) => {
    console.error(`Export stopped: ${err.message}. Run it again to carry on.`)
    process.exitCode = 1
  })
}
