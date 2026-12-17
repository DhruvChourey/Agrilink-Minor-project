import request from 'supertest'
import bcrypt from 'bcrypt'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { app } from '../src/app.js'
import { env } from '../src/config/env.js'
import { connectDb, disconnectDb } from '../src/db.js'
import { MODELS, User, Order, Listing, Mandi } from '../src/models/index.js'
import { signToken } from '../src/services/auth.js'
import { resetRateLimits } from '../src/middleware/rateLimit.js'
import { backtest } from '../src/services/modelInfo.js'

let mongo
let admin, farmer, buyer

const bearer = (user) => ({ Authorization: `Bearer ${signToken(user)}` })
const get = (who, url) => request(app).get(url).set(bearer(who))
const patch = (who, url, body) => request(app).patch(url).set(bearer(who)).send(body)
const post = (who, url, body) => request(app).post(url).set(bearer(who)).send(body)

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  await connectDb(mongo.getUri())
  await Promise.all(MODELS.map((m) => m.init()))
}, 120000)

beforeEach(async () => {
  await Promise.all(MODELS.map((m) => m.deleteMany({})))
  await resetRateLimits()
  const passwordHash = await bcrypt.hash('secret1', 10)
  admin = await User.create({ role: 'admin', name: 'Admin', email: 'admin@test.in', passwordHash })
  farmer = await User.create({ role: 'farmer', name: 'Ramesh Patel', phone: '9111111111', district: 'Dewas', passwordHash })
  buyer = await User.create({ role: 'buyer', name: 'Ganesh Traders', phone: '9222222222', district: 'Indore', passwordHash })
})

afterAll(async () => {
  await disconnectDb()
  await mongo.stop()
})

test('every admin route is for admins only', async () => {
  for (const url of ['metrics', 'model', 'users', 'listings', 'orders', 'notifications', 'mandis', 'commodities']) {
    expect((await get(farmer, `/api/admin/${url}`)).status).toBe(403)
  }
  expect((await post(buyer, '/api/admin/sync')).status).toBe(403)
  expect((await post(farmer, '/api/admin/reset-demo', { confirm: 'RESET' })).status).toBe(403)
  expect((await request(app).get('/api/admin/metrics')).status).toBe(401)
})

test('overview: counts, and GMV from completed orders only', async () => {
  const order = (code, stage, totalAmount) => ({
    code, stage, totalAmount, listingId: admin._id.constructor.createFromTime(totalAmount), bidId: admin._id,
    farmerId: farmer._id, buyerId: buyer._id, commodityId: admin._id, quantity: 1, finalPrice: totalAmount,
  })
  await Order.create([order('ORD-1', 3, 1000), order('ORD-2', 3, 500), order('ORD-3', 1, 9000)])
  await Listing.create({ code: 'LST-1', farmerId: farmer._id, commodityId: admin._id, quantity: 5, grade: 'A', floorPrice: 100 })

  const { body } = await get(admin, '/api/admin/metrics')
  expect(body.users).toMatchObject({ total: 3, byRole: { farmer: 1, fpo: 0, buyer: 1, admin: 1 }, blocked: 0 })
  expect(body.listings.byStatus).toEqual({ OPEN: 1, SOLD: 0, CANCELLED: 0 })
  expect(body.orders.byStage.map((s) => s.count)).toEqual([0, 1, 0, 2])
  expect(body).toMatchObject({ gmv: 1500, tradeValue: 10500 })
  expect(body.tradesPerDay.at(-1).count).toBe(3)
  expect(body.model.version).toBe('baseline-v0')
})

test('a blocked user can neither sign in nor use a token', async () => {
  const login = (password) => request(app).post('/api/auth/login').send({ identifier: farmer.phone, password })
  const oldToken = bearer(farmer)

  expect((await patch(admin, `/api/admin/users/${farmer._id}`, { blocked: true })).body.user.blocked).toBe(true)

  const res = await login('secret1')
  expect(res.status).toBe(403)
  expect(res.body.error.code).toBe('ACCOUNT_BLOCKED')
  expect((await login('wrong')).status).toBe(401) // says nothing about the block
  expect((await request(app).get('/api/auth/me').set(oldToken)).status).toBe(403)
  expect((await request(app).get('/api/listings').set(oldToken)).status).toBe(403)

  await patch(admin, `/api/admin/users/${farmer._id}`, { blocked: false })
  expect((await login('secret1')).status).toBe(200)
  expect((await patch(admin, `/api/admin/users/${admin._id}`, { blocked: true })).status).toBe(403)
})

test('user search, without password hashes', async () => {
  const res = await get(admin, '/api/admin/users?search=ganesh')
  expect(res.body.total).toBe(1)
  expect(res.body.users[0]).toMatchObject({ name: 'Ganesh Traders', role: 'buyer' })
  expect(res.body.users[0].passwordHash).toBeUndefined()
  expect((await get(admin, '/api/admin/users?role=farmer')).body.total).toBe(1)
  expect((await get(admin, '/api/admin/users?search=(.*')).body.total).toBe(0) // not treated as a pattern
})

test('a mandi can be added and paused', async () => {
  const added = await post(admin, '/api/admin/mandis', { nameEn: 'Khandwa', district: 'Khandwa', lat: 21.83, lng: 76.35 })
  expect(added.status).toBe(201)
  expect((await patch(admin, '/api/admin/mandis/khandwa', { active: false })).body.mandi.active).toBe(false)
  expect((await request(app).get('/api/mandis')).body.mandis).toHaveLength(0)
  expect(await Mandi.countDocuments()).toBe(1)
})

test('the MAPE replay scores a flat price as exact', () => {
  const flat = Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 0, i + 1)), modalPrice: 1000, source: 'agmarknet' }))
  const { model, naive } = backtest(flat)
  expect(model.length).toBeGreaterThan(0)
  expect(Math.max(...model, ...naive)).toBe(0)
})

test('reset-demo needs the typed confirmation, is off in production, and reloads the sample data', async () => {
  expect((await post(admin, '/api/admin/reset-demo', {})).status).toBe(400)

  env.NODE_ENV = 'production'
  const refused = await post(admin, '/api/admin/reset-demo', { confirm: 'RESET' })
  env.NODE_ENV = 'test'
  expect(refused.status).toBe(403)
  expect(await User.countDocuments()).toBe(3)

  const res = await post(admin, '/api/admin/reset-demo', { confirm: 'RESET' })
  expect(res.body.counts).toMatchObject({ users: 12, mandiprices: 2400, listings: 9, bids: 6, orders: 2 })
})
