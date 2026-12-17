import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { connectDb, disconnectDb } from '../src/db.js'
import { MODELS, User, Commodity, Mandi, MandiPrice, Listing, Bid, Order, Notification } from '../src/models/index.js'
import { buildSeedData, DEMO_LOGINS } from '../scripts/seedData.js'

let mongo

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  await connectDb(mongo.getUri())
  await Promise.all(MODELS.map((m) => m.init()))
}, 120000)

afterAll(async () => {
  await disconnectDb()
  await mongo.stop()
})

const oid = () => new mongoose.Types.ObjectId()

describe('models', () => {
  test('there are exactly the 9 collections of the report', () => {
    expect(MODELS.map((m) => m.collection.name).sort()).toEqual(
      ['bids', 'commodities', 'listings', 'mandiprices', 'mandis', 'notifications', 'orders', 'priceforecasts', 'users'],
    )
  })

  test('one price per mandi, commodity and day', async () => {
    const price = { mandiId: oid(), commodityId: oid(), date: new Date('2026-01-01'), minPrice: 90, maxPrice: 110, modalPrice: 100, source: 'test' }
    await MandiPrice.create(price)
    await expect(MandiPrice.create(price)).rejects.toMatchObject({ code: 11000 })
  })

  test('users without a phone do not collide', async () => {
    const admin = (email) => ({ name: 'A', role: 'admin', email })
    await User.create(admin('a@x.in'))
    await expect(User.create(admin('b@x.in'))).resolves.toBeDefined()
  })

  test('a given createdAt is kept, and the password hash stays private', async () => {
    const createdAt = new Date('2026-01-01')
    const [saved] = await User.insertMany([{ name: 'F', role: 'farmer', phone: '9000000099', passwordHash: 'h', createdAt }])
    const found = await User.findById(saved._id)
    expect(found.createdAt).toEqual(createdAt)
    expect(found.passwordHash).toBeUndefined()
    expect(saved.toJSON().passwordHash).toBeUndefined()
  })
})

// Checks the documents in memory only; nothing here is inserted
describe('seed data', () => {
  let data
  beforeAll(async () => {
    data = await buildSeedData()
  })

  test('every document passes its schema', async () => {
    const plan = [
      [User, data.users], [Commodity, data.commodities], [Mandi, data.mandis], [MandiPrice, data.mandiprices],
      [Listing, data.listings], [Bid, data.bids], [Order, data.orders], [Notification, data.notifications],
    ]
    for (const [Model, docs] of plan) {
      for (const doc of docs) await new Model(doc).validate()
    }
  })

  test('has the expected counts', () => {
    const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]))
    expect(counts).toEqual({ commodities: 5, mandis: 8, users: 12, mandiprices: 2400, listings: 9, bids: 6, orders: 2, notifications: 4 })
  })

  test('demo passwords match their hashes', async () => {
    for (const { phone, email, password } of Object.values(DEMO_LOGINS)) {
      const user = data.users.find((u) => (phone ? u.phone === phone : u.email === email))
      expect(await bcrypt.compare(password, user.passwordHash)).toBe(true)
    }
    expect(data.users.filter((u) => u.passwordHash)).toHaveLength(3)
  })

  test('bids meet the floor, and each order follows its listing and accepted bid', () => {
    for (const bid of data.bids) {
      const listing = data.listings.find((l) => l._id === bid.listingId)
      expect(bid.bidPrice).toBeGreaterThanOrEqual(listing.floorPrice)
      expect(bid.createdAt.getTime()).toBeGreaterThan(listing.createdAt.getTime())
    }
    for (const order of data.orders) {
      const bid = data.bids.find((b) => b._id === order.bidId)
      expect(bid.status).toBe('ACCEPTED')
      expect(order.createdAt.getTime()).toBeGreaterThan(bid.createdAt.getTime())
      expect(order.stageHistory).toHaveLength(order.stage + 1)
    }
  })
})
