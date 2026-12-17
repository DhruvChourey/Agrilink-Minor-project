import { jest } from '@jest/globals'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { connectDb, disconnectDb } from '../src/db.js'
import { User, Commodity, Mandi, MandiPrice, Notification } from '../src/models/index.js'
import { baselineForecast, liveDays, getForecast } from '../src/services/forecast.js'
import { adviceAllowed, backtest, measureBaseline } from '../src/services/baseline.js'
import { env } from '../src/config/env.js'
import { rankMandis } from '../src/services/bestMandi.js'
import { netPerQtl } from '../src/services/bestMandi.js'
import { roadKm, haversineKm } from '../src/services/osrm.js'
import { normalise, fetchRecords } from '../src/services/agmarknet.js'
import { shownRow } from '../src/services/prices.js'
import { interpolate, runPriceSync } from '../src/services/priceSync.js'
import { savePrices } from '../scripts/backfill.js'

const day = (n) => new Date(Date.UTC(2026, 0, n))

describe('price rules', () => {
  test('best mandi: price − transport per qtl − 1% fee', () => {
    // 38 km × ₹28 ÷ 20 qtl = 53.2, fee 18.5
    expect(netPerQtl({ price: 1850, km: 38, ratePerKm: 28, quantity: 20, feePct: 0.01 })).toEqual({ gross: 1850, transport: 53, fees: 19, net: 1778 })
  })

  test('distance falls back to Haversine × 1.28 when OSRM fails', async () => {
    const from = [76.12, 22.98]
    const to = [75.86, 22.72]
    const result = await roadKm(from, to) // the test OSRM address refuses connections
    expect(result.source).toBe('estimate')
    expect(result.km).toBeCloseTo(haversineKm(from, to) * 1.28, 0)

    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ routes: [{ distance: 41230 }] }) })
    expect(await roadKm([76, 23], to)).toEqual({ km: 41.2, source: 'osrm' })
    spy.mockRestore()
  })

  test('baseline forecast: 7 days that follow the trend, inside a widening band', () => {
    const series = Array.from({ length: 30 }, (_, i) => ({ date: day(i + 1), modalPrice: 1000 + i * 10 }))
    const days = baselineForecast(series)
    expect(days).toHaveLength(7)
    expect(days[0]).toMatchObject({ date: day(31), modal: 1300 })
    expect(days[6].modal).toBe(1360)
    for (const d of days) expect(d.lo).toBeLessThan(d.modal)
    for (const d of days) expect(d.hi).toBeGreaterThan(d.modal)
  })

  test('missing days are filled by linear interpolation', () => {
    const filled = interpolate({ date: day(1), minPrice: 90, maxPrice: 120, modalPrice: 100 }, { date: day(4), minPrice: 120, maxPrice: 150, modalPrice: 130 })
    expect(filled.map((f) => [f.date, f.modalPrice, f.filled])).toEqual([[day(2), 110, true], [day(3), 120, true]])
  })

  test('Agmarknet rows are merged per mandi and day', () => {
    const row = { market: 'Indore(F&V) APMC', arrival_date: '05/01/2026', min_price: '900', max_price: '1100', modal_price: '1000' }
    const rows = normalise([row, { ...row, max_price: '1300', modal_price: '1200' }, { ...row, market: 'Nagpur' }], ['indore'])
    expect(rows).toEqual([{ mandi: 'indore', date: day(5), minPrice: 900, maxPrice: 1300, modalPrice: 1100 }])
  })
})

describe('sync without an API key', () => {
  let mongo
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    await connectDb(mongo.getUri())
  }, 120000)
  afterAll(async () => {
    await disconnectDb()
    await mongo.stop()
  })

  test('skips the fetch, and sends each met alert once a day', async () => {
    const onion = await Commodity.create({ slug: 'onion', nameEn: 'Onion', nameHi: 'प्याज़', category: 'Vegetable' })
    const indore = await Mandi.create({ slug: 'indore', nameEn: 'Indore', nameHi: 'इंदौर', district: 'Indore', location: { coordinates: [75.86, 22.72] } })
    await MandiPrice.create({ mandiId: indore._id, commodityId: onion._id, date: day(10), minPrice: 1700, maxPrice: 1900, modalPrice: 1850, source: 'test' })
    const alert = { commodityId: onion._id, mandiId: indore._id }
    await User.create({ name: 'F', role: 'farmer', phone: '9111111111', alerts: [{ ...alert, op: '>', price: 1800 }, { ...alert, op: '<', price: 1500 }] })
    const spy = jest.spyOn(globalThis, 'fetch')

    const morning = new Date('2026-01-11T00:30:00Z') // 06:00 IST
    expect(await runPriceSync(morning)).toEqual({ skipped: true, reason: 'DATA_GOV_API_KEY is empty', alertsSent: 1 })
    expect((await runPriceSync(new Date('2026-01-11T10:00:00Z'))).alertsSent).toBe(0)
    expect((await runPriceSync(new Date('2026-01-12T00:30:00Z'))).alertsSent).toBe(1)
    expect(await Notification.countDocuments({ kind: 'price', channel: 'SMS' })).toBe(2)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})

describe('data.gov.in feed', () => {
  test('keeps only the exact crop: "Potato" must not pull in "Sweet Potato"', async () => {
    const records = [{ commodity: 'Potato' }, { commodity: 'Sweet Potato' }]
    const spy = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: true, json: async () => ({ records }) })
    expect(await fetchRecords('test-key', 'Potato')).toEqual([{ commodity: 'Potato' }])
    spy.mockRestore()
  })

  test('a live row does not show the sample arrivals left on it', () => {
    const row = { modalPrice: 100, arrivals: 424 }
    expect(shownRow({ ...row, source: 'agmarknet' })).toEqual({ modalPrice: 100, source: 'agmarknet' })
    expect(shownRow({ ...row, source: 'seed' })).toEqual({ ...row, source: 'seed' })
  })
})

describe('no forecast until 7 consecutive real days', () => {
  const run = (...sources) => sources.map((source, i) => ({ date: day(i + 1), source }))
  const real = (n) => Array(n).fill('agmarknet')

  test('counts only the newest unbroken run of real prices', () => {
    expect(liveDays(run('seed', 'seed'))).toBe(0)
    expect(liveDays(run('seed', ...real(6)))).toBe(6)
    expect(liveDays(run(...real(7), 'seed'))).toBe(0)
    expect(liveDays(run('seed', 'agmarknet', 'interpolated', 'interpolated', ...real(4)))).toBe(7)
    expect(liveDays(run('seed', 'interpolated', ...real(6)))).toBe(6) // filled from a sample price
    expect(liveDays(run('agmarknet', 'interpolated', 'interpolated', 'interpolated', ...real(3)))).toBe(3)
    expect(liveDays([{ date: day(1), source: 'agmarknet' }, { date: day(3), source: 'agmarknet' }])).toBe(1) // a missing day
  })

  let mongo
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    await connectDb(mongo.getUri())
  }, 120000)
  afterAll(async () => {
    await disconnectDb()
    await mongo.stop()
  })

  test('6 real days: no forecast or advice, best mandi uses today. 7th day: forecast from real prices only', async () => {
    const onion = await Commodity.create({ slug: 'onion', nameEn: 'Onion', nameHi: 'प्याज़', category: 'Vegetable' })
    const indore = await Mandi.create({ slug: 'indore', nameEn: 'Indore', nameHi: 'इंदौर', district: 'Indore', location: { coordinates: [75.86, 22.72] } })
    const price = (n, modalPrice, source) => ({ mandiId: indore._id, commodityId: onion._id, date: day(n), minPrice: modalPrice, maxPrice: modalPrice, modalPrice, source })
    // Sample prices far below the real ones, then six real days
    await MandiPrice.insertMany([...[1, 2, 3, 4, 5].map((n) => price(n, 500, 'seed')), ...[6, 7, 8, 9, 10, 11].map((n) => price(n, 2000, 'agmarknet'))])
    const ask = { commodity: 'onion', quantity: 20, useForecast: true, from: [75.86, 22.72] }

    expect(await getForecast(onion._id, indore._id)).toMatchObject({ available: false, liveDays: 6, days: [], trend: null, changePct: null })
    expect((await rankMandis(ask))[0]).toMatchObject({ gross: 2000, priceBasis: 'today' })

    await MandiPrice.create(price(12, 2000, 'agmarknet'))
    const ready = await getForecast(onion._id, indore._id)
    expect(ready).toMatchObject({ available: true, liveDays: 7, changePct: 0 }) // flat: the sample prices are ignored
    expect(ready.days).toHaveLength(7)
    // A forecast, but not yet enough history to show it beats naive: no advice, no ranking on it
    expect(ready).toMatchObject({ advice: false, trend: null })
    expect((await rankMandis(ask))[0].priceBasis).toBe('today')
    expect(await MandiPrice.countDocuments()).toBe(12) // nothing removed
  })

  test('advice switches on only when the model beats "price stays the same" on real prices', async () => {
    await MandiPrice.deleteMany({})
    const [onion, indore] = [await Commodity.findOne(), await Mandi.findOne()]
    const price = (n, modalPrice, source) => ({ mandiId: indore._id, commodityId: onion._id, date: day(n), minPrice: modalPrice, maxPrice: modalPrice, modalPrice, source })
    // A steady climb, which the trend follows and naive misses. The sample rows before it swing wildly
    await MandiPrice.insertMany([
      ...Array.from({ length: 30 }, (_, i) => price(i + 1, i % 2 ? 9000 : 100, 'seed')),
      ...Array.from({ length: 30 }, (_, i) => price(i + 31, 1000 + i * 50, 'agmarknet')),
    ])
    const ask = { commodity: 'onion', quantity: 20, useForecast: true, from: [75.86, 22.72] }

    const measured = await measureBaseline()
    expect(measured.mape).toBeLessThan(1) // the sample swings are not counted
    expect(measured.naiveMape).toBeGreaterThan(5)
    expect(await getForecast(onion._id, indore._id)).toMatchObject({ advice: true, trend: 'hold' })
    expect((await rankMandis(ask))[0].priceBasis).toBe('forecast')

    env.ADVICE_MIN_GAIN = 50 // ask for a bigger lead than it has
    expect(await getForecast(onion._id, indore._id)).toMatchObject({ advice: false, trend: null })
    expect((await rankMandis(ask))[0].priceBasis).toBe('today')
    env.ADVICE_MIN_GAIN = 0
  })

  test('a tie is not a win, and the replay never crosses sample rows', () => {
    expect(adviceAllowed({ mape: 10, naiveMape: 10 })).toBe(false)
    expect(adviceAllowed({ mape: null, naiveMape: null })).toBe(false)
    const row = (n, source) => ({ date: day(n), modalPrice: 1000, source })
    const broken = Array.from({ length: 30 }, (_, i) => row(i + 1, i === 15 ? 'seed' : 'agmarknet'))
    expect(backtest(broken).model).toHaveLength(0) // neither side of the break is long enough
  })
})

describe('backfill', () => {
  let mongo
  beforeAll(async () => {
    mongo = await MongoMemoryServer.create()
    await connectDb(mongo.getUri())
    await MandiPrice.syncIndexes()
  }, 120000)
  afterAll(async () => {
    await disconnectDb()
    await mongo.stop()
  })

  test('replaces sample days, fills gaps of up to 2 days, leaves longer gaps, never duplicates', async () => {
    const pair = { commodityId: '64b000000000000000000001', mandiId: '64b000000000000000000002' }
    const price = (n, modalPrice) => ({ date: day(n), minPrice: modalPrice - 100, maxPrice: modalPrice + 100, modalPrice })
    await MandiPrice.insertMany(Array.from({ length: 9 }, (_, i) => ({ ...pair, ...price(i + 1, 500), source: 'seed' })))

    // Real on days 1, 4 (two days missing) and 8 (three days missing)
    const fetched = [price(1, 1000), price(4, 1300), price(8, 2000)]
    expect(await savePrices(pair.commodityId, pair.mandiId, fetched)).toEqual({ real: 3, filled: 2 })
    await savePrices(pair.commodityId, pair.mandiId, fetched) // running it again changes nothing

    const rows = await MandiPrice.find(pair).sort({ date: 1 }).lean()
    expect(rows.map((r) => r.source)).toEqual(['agmarknet', 'interpolated', 'interpolated', 'agmarknet', 'seed', 'seed', 'seed', 'agmarknet', 'seed'])
    expect(rows.map((r) => r.modalPrice)).toEqual([1000, 1100, 1200, 1300, 500, 500, 500, 2000, 500])
  })
})
