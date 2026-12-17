import { jest } from '@jest/globals'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { connectDb, disconnectDb } from '../src/db.js'
import { User, Commodity, Mandi, MandiPrice, Notification } from '../src/models/index.js'
import { baselineForecast } from '../src/services/forecast.js'
import { netPerQtl } from '../src/services/bestMandi.js'
import { roadKm, haversineKm } from '../src/services/osrm.js'
import { normalise, fetchRecords } from '../src/services/agmarknet.js'
import { shownRow } from '../src/services/prices.js'
import { interpolate, runPriceSync } from '../src/services/priceSync.js'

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
