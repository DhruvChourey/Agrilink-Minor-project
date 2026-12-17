import request from 'supertest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import { app } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/db.js'
import { MODELS, User, Commodity, Mandi, MandiPrice, Listing, Bid, Order, Notification } from '../src/models/index.js'
import { signToken } from '../src/services/auth.js'

// Transactions need a replica set
let mongo
let farmer, otherFarmer, buyer, buyer2

beforeAll(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await connectDb(mongo.getUri())
  await Promise.all(MODELS.map((m) => m.init()))

  const onion = await Commodity.create({ slug: 'onion', nameEn: 'Onion', nameHi: 'प्याज़', category: 'Vegetable' })
  const indore = await Mandi.create({ slug: 'indore', nameEn: 'Indore', nameHi: 'इंदौर', district: 'Indore', location: { coordinates: [75.86, 22.72] } })
  await MandiPrice.create(
    [1, 2, 3].map((d) => ({ mandiId: indore._id, commodityId: onion._id, date: new Date(Date.UTC(2026, 0, d)), minPrice: 1700, maxPrice: 1900, modalPrice: 1850, source: 'test' })),
  )
}, 120000)

beforeEach(async () => {
  await Promise.all([User, Listing, Bid, Order, Notification].map((m) => m.deleteMany({})))
  const make = async (role, name, phone) => {
    const user = await User.create({ role, name, phone, village: 'Bisalkhedi', district: 'Dewas' })
    return { user, auth: { Authorization: `Bearer ${signToken(user)}` } }
  }
  farmer = await make('farmer', 'Ramesh', '9111111111')
  otherFarmer = await make('farmer', 'Sunita', '9111111112')
  buyer = await make('buyer', 'Ganesh Traders', '9222222221')
  buyer2 = await make('buyer', 'FreshKart', '9222222222')
})

afterAll(async () => {
  await disconnectDb()
  await mongo.stop()
})

const post = (who, url, body) => request(app).post(url).set(who.auth).send(body)
const patch = (who, url, body) => request(app).patch(url).set(who.auth).send(body)
const lot = { commodity: 'onion', quantity: 20, grade: 'A', floorPrice: 1820 }
const newListing = async () => (await post(farmer, '/api/listings', lot)).body.listing.code
const bid = (who, code, bidPrice) => post(who, `/api/listings/${code}/bids`, { bidPrice })
const accept = (who, code, bidCode) => post(who, `/api/listings/${code}/bids/${bidCode}/accept`)

describe('listings and bids', () => {
  test('codes count up, and browsing needs no sign-in and shows no phone', async () => {
    const created = await post(farmer, '/api/listings', lot)
    expect(created.status).toBe(201)
    expect(created.body.listing).toMatchObject({ code: 'LST-1001', status: 'OPEN', farmer: { name: 'Ramesh' } })
    expect(created.body.advisory.suggestedFloor).toEqual({ min: 1790, max: 1870 })
    expect(await newListing()).toBe('LST-1002')

    const res = await request(app).get('/api/listings?commodity=onion')
    expect(res.body.listings).toHaveLength(2)
    expect(JSON.stringify(res.body)).not.toContain(farmer.user.phone)
    expect((await request(app).get('/api/listings?mine=true')).status).toBe(401)
  })

  test('a bid below the floor is a 400; at the floor it is accepted and the farmer is told', async () => {
    const code = await newListing()
    const low = await bid(buyer, code, 1819)
    expect(low.status).toBe(400)
    expect(low.body.error).toEqual({ code: 'BID_BELOW_FLOOR', message: "Bid is below the farmer's floor price of ₹1,820/qtl" })
    expect(await Bid.countDocuments()).toBe(0)

    const ok = await bid(buyer, code, 1820)
    expect(ok.status).toBe(201)
    expect(ok.body.bid).toMatchObject({ code: 'BID-3001', status: 'PENDING' })
    expect(await Notification.countDocuments({ userId: farmer.user._id, kind: 'bid', channel: 'SMS' })).toBe(1)
  })

  test('cross-role and other people’s lots are 403', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    expect((await bid(farmer, code, 1900)).status).toBe(403)
    expect((await post(buyer, '/api/listings', lot)).status).toBe(403)
    expect((await accept(buyer, code, 'BID-3001')).status).toBe(403)
    expect((await accept(otherFarmer, code, 'BID-3001')).status).toBe(403)
    expect((await patch(otherFarmer, `/api/listings/${code}`, { status: 'CANCELLED' })).status).toBe(403)
  })

  test('a cancelled lot takes no more bids', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    expect((await patch(farmer, `/api/listings/${code}`, { status: 'CANCELLED' })).body.listing.status).toBe('CANCELLED')
    expect((await Bid.findOne()).status).toBe('REJECTED')
    expect((await bid(buyer2, code, 1900)).status).toBe(409)
  })
})

describe('blocked users', () => {
  const setBlocked = (who, blocked) => User.updateOne({ _id: who.user._id }, { blocked })
  const browse = async () => (await request(app).get('/api/listings')).body.listings

  test('a blocked farmer’s open lot disappears, takes no bids, and comes back', async () => {
    const code = await newListing()

    await setBlocked(farmer, true)
    expect(await browse()).toHaveLength(0)
    expect((await request(app).get(`/api/listings/${code}`)).status).toBe(404)
    expect((await bid(buyer, code, 1900)).status).toBe(409)

    await setBlocked(farmer, false)
    expect(await browse()).toHaveLength(1)
    expect((await bid(buyer, code, 1900)).status).toBe(201)
  })

  test('a blocked buyer’s bid is not ranked or accepted until unblocked', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    await bid(buyer2, code, 1860)
    const ownerSees = async () => (await request(app).get(`/api/listings/${code}`).set(farmer.auth)).body.bids.map((b) => b.bidPrice)

    await setBlocked(buyer, true)
    expect((await browse())[0]).toMatchObject({ bidCount: 1, topBid: 1860 })
    expect(await ownerSees()).toEqual([1860])
    expect((await accept(farmer, code, 'BID-3001')).status).toBe(409)
    expect((await Listing.findOne({ code })).status).toBe('OPEN')

    await setBlocked(buyer, false)
    expect((await browse())[0]).toMatchObject({ bidCount: 2, topBid: 1900 })
    expect(await ownerSees()).toEqual([1900, 1860])
    expect((await accept(farmer, code, 'BID-3001')).status).toBe(201)
  })
})

describe('accept and orders', () => {
  test('accept sells the lot, rejects the rest and opens one order; twice is impossible', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    await bid(buyer2, code, 1860)

    const res = await accept(farmer, code, 'BID-3001')
    expect(res.status).toBe(201)
    expect(res.body.order).toMatchObject({ code: 'ORD-501', stage: 0, finalPrice: 1900, totalAmount: 38000 })
    expect((await Listing.findOne({ code })).status).toBe('SOLD')
    expect((await Bid.find().sort({ code: 1 })).map((b) => b.status)).toEqual(['ACCEPTED', 'REJECTED'])

    for (const again of ['BID-3001', 'BID-3002']) expect((await accept(farmer, code, again)).status).toBe(409)
    expect(await Order.countDocuments()).toBe(1)
  })

  test('two accepts at the same moment still make one order', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    await bid(buyer2, code, 1860)
    const results = await Promise.all([accept(farmer, code, 'BID-3001'), accept(farmer, code, 'BID-3002')])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
    expect(await Order.countDocuments()).toBe(1)
    expect(await Bid.countDocuments({ status: 'ACCEPTED' })).toBe(1)
  })

  test('only the farmer advances, from stage 0 to 3', async () => {
    const code = await newListing()
    await bid(buyer, code, 1900)
    await accept(farmer, code, 'BID-3001')

    const advance = (who) => patch(who, '/api/orders/ORD-501/advance')
    expect((await advance(buyer)).status).toBe(403)
    expect((await advance(otherFarmer)).status).toBe(403)
    for (const stage of [1, 2, 3]) expect((await advance(farmer)).body.order.stage).toBe(stage)
    expect((await advance(farmer)).status).toBe(409)
    expect((await Order.findOne()).stageHistory).toHaveLength(4)

    const mine = await request(app).get('/api/orders').set(buyer.auth)
    expect(mine.body.orders).toHaveLength(1)
    expect((await request(app).get('/api/orders').set(buyer2.auth)).body.orders).toHaveLength(0)

    const inbox = (await request(app).get('/api/notifications').set(buyer.auth)).body.notifications
    expect(inbox).toHaveLength(4) // confirmed + three stage changes
    expect((await patch(buyer2, `/api/notifications/${inbox[0]._id}/read`)).status).toBe(404)
    expect((await patch(buyer, `/api/notifications/${inbox[0]._id}/read`)).body.notification.read).toBe(true)
  })
})

describe('price snapshot', () => {
  it('returns history and forecast, leaves out a mandi without prices, and needs a token', async () => {
    const empty = await Mandi.create({ slug: 'khandwa', nameEn: 'Khandwa', nameHi: 'खंडवा', district: 'Khandwa', location: { coordinates: [76.35, 21.82] } })
    const res = await request(app).get('/api/prices/snapshot').set(buyer.auth)
    await empty.deleteOne()

    expect(res.status).toBe(200)
    expect(res.body.commodities.map((c) => c.slug)).toEqual(['onion'])
    expect(res.body.mandis.map((m) => m.slug)).toEqual(['indore'])
    expect(res.body.series).toHaveLength(1)
    expect(res.body.series[0].history).toHaveLength(3)
    expect(res.body.series[0].forecast).toEqual([]) // no live prices yet
    expect((await request(app).get('/api/prices/snapshot')).status).toBe(401)
  })
})
