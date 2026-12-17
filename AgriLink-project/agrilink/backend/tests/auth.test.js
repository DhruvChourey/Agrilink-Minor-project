import express from 'express'
import request from 'supertest'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { app } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/db.js'
import { User } from '../src/models/index.js'
import { requireAuth, requireRole } from '../src/middleware/auth.js'
import { errorHandler } from '../src/middleware/errorHandler.js'
import { resetRateLimits } from '../src/middleware/rateLimit.js'

let mongo

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  await connectDb(mongo.getUri())
  await User.init()
}, 120000)

beforeEach(async () => {
  await User.deleteMany({})
  await resetRateLimits()
})

afterAll(async () => {
  await disconnectDb()
  await mongo.stop()
})

const farmer = { role: 'farmer', name: 'Test Farmer', phone: '9111111111', password: 'secret1', village: 'Bisalkhedi', district: 'Dewas' }
const buyer = { role: 'buyer', name: 'Test Buyer', phone: '9222222222', password: 'secret2', business: { name: 'Test Traders' } }

const register = (body) => request(app).post('/api/auth/register').send(body)
const login = (identifier, password) => request(app).post('/api/auth/login').send({ identifier, password })
const getMe = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)
const patchMe = (token, body) => request(app).patch('/api/auth/me').set('Authorization', `Bearer ${token}`).send(body)
const tokenFor = async (body) => (await register(body)).body.token

const fpo = { ...farmer, role: 'fpo', name: 'Test FPO', phone: '9666666666' }

const createAdmin = async () =>
  User.create({ name: 'Admin', role: 'admin', email: 'admin@test.in', passwordHash: await bcrypt.hash('adminpass', 10) })

describe('register', () => {
  test('creates a farmer and returns a 7 day HS256 token, never the hash', async () => {
    const res = await register(farmer)
    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ role: 'farmer', phone: farmer.phone, village: 'Bisalkhedi', language: 'en' })
    expect(res.body.user.passwordHash).toBeUndefined()

    const { header, payload } = jwt.decode(res.body.token, { complete: true })
    expect(header.alg).toBe('HS256')
    expect(payload).toMatchObject({ sub: res.body.user._id, role: 'farmer' })
    expect(payload.exp - payload.iat).toBe(7 * 24 * 60 * 60)

    const stored = await User.findOne({ phone: farmer.phone }).select('+passwordHash')
    expect(stored.passwordHash).not.toContain(farmer.password)
    expect(await bcrypt.compare(farmer.password, stored.passwordHash)).toBe(true)
  })

  test('creates a buyer; GSTIN is optional, may be blank, and is upper-cased', async () => {
    expect((await register(buyer)).status).toBe(201)

    const blank = await register({ ...buyer, phone: '9222222223', business: { name: 'B Co', gstin: '' } })
    expect(blank.status).toBe(201)
    expect(blank.body.user.business.gstin).toBeUndefined()

    const lower = await register({ ...buyer, phone: '9222222224', business: { name: 'C Co', gstin: '23abcde1234f1z5' } })
    expect(lower.body.user.business.gstin).toBe('23ABCDE1234F1Z5')
  })

  test('creates an FPO; the organisation name is optional and may be blank', async () => {
    const named = await register({ ...fpo, fpo: { name: 'Kisan Test Producers' } })
    expect(named.status).toBe(201)
    expect(named.body.user).toMatchObject({ role: 'fpo', village: 'Bisalkhedi', district: 'Dewas', fpo: { name: 'Kisan Test Producers' } })
    expect(jwt.decode(named.body.token).role).toBe('fpo')
    expect((await login(fpo.phone, fpo.password)).status).toBe(200)

    const detailed = await register({ ...fpo, phone: '9666666667', fpo: { name: 'Kisan FPO', regNo: 'U01403MP2021', members: '320' } })
    expect(detailed.status).toBe(201)
    expect(detailed.body.user.fpo).toMatchObject({ regNo: 'U01403MP2021', members: 320 })

    const blank = await register({ ...fpo, phone: '9666666668', fpo: { name: '' } })
    expect(blank.status).toBe(201)
    expect(blank.body.user.fpo?.name).toBeUndefined()
  })

  test.each([
    ['an FPO with a member count of zero', { ...fpo, fpo: { members: 0 } }, 'fpo.members'],
    ['an FPO without a village', { ...fpo, village: undefined }, 'village: is required'],
    ['an FPO without a district', { ...fpo, district: undefined }, 'district: is required'],
    ['FPO details on a farmer', { ...farmer, fpo: { name: 'X FPO' } }, 'fpo'],
    ['bad GSTIN', { ...buyer, business: { name: 'B Co', gstin: '12345' } }, 'business.gstin'],
    ['no business name', { ...buyer, business: {} }, 'business.name'],
    ['no village', { ...farmer, village: undefined }, 'village: is required'],
    ['short password', { ...farmer, password: '12345' }, 'password'],
    ['bad phone', { ...farmer, phone: '12345' }, 'phone'],
    ['extra field', { ...farmer, email: 'x@y.in' }, 'email'],
  ])('rejects %s', async (name, body, expected) => {
    const res = await register(body)
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('VALIDATION_ERROR')
    expect(res.body.error.message).toContain(expected)
  })

  test.each(['admin', 'trader', undefined])('role %s cannot register', async (role) => {
    const res = await register({ ...farmer, role })
    expect(res.status).toBe(400)
    expect(res.body.error.message).toContain('must be farmer, fpo or buyer')
    expect(await User.countDocuments()).toBe(0)
  })

  test('rejects a duplicate phone, even for another role', async () => {
    await register(farmer)
    const res = await register({ ...buyer, phone: farmer.phone })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('PHONE_TAKEN')
    expect(await User.countDocuments()).toBe(1)
  })
})

describe('login', () => {
  test('phone and password', async () => {
    await register(farmer)
    const res = await login(farmer.phone, farmer.password)
    expect(res.status).toBe(200)
    expect(res.body.token).toEqual(expect.any(String))
    expect(res.body.user.passwordHash).toBeUndefined()
  })

  test('admin signs in with email, in any letter case', async () => {
    await createAdmin()
    const res = await login('Admin@Test.in', 'adminpass')
    expect(res.status).toBe(200)
    expect(res.body.user.role).toBe('admin')
  })

  test('every kind of wrong credentials gets the same 401', async () => {
    await register(farmer)
    await createAdmin()
    await User.create({ name: 'No Password', role: 'farmer', phone: '9333333333' })

    const attempts = [
      [farmer.phone, 'wrong-password'],
      ['9444444444', farmer.password],
      ['9333333333', 'anything'],
      ['admin@test.in', 'wrong-password'],
      ['nobody@test.in', 'adminpass'],
    ]
    for (const [identifier, password] of attempts) {
      const res = await login(identifier, password)
      expect(res.status).toBe(401)
      expect(res.body).toEqual({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong phone/email or password' } })
    }
  })

  test('5 failures lock that account for a while, not others', async () => {
    await register(farmer)
    await register(buyer)
    for (let i = 0; i < 5; i++) expect((await login(farmer.phone, 'wrong')).status).toBe(401)

    const locked = await login(farmer.phone, farmer.password)
    expect(locked.status).toBe(429)
    expect(locked.body.error.code).toBe('RATE_LIMITED')
    expect((await login(buyer.phone, buyer.password)).status).toBe(200)
  })

  test('successful sign-ins do not count towards the limit', async () => {
    await register(farmer)
    for (let i = 0; i < 7; i++) expect((await login(farmer.phone, farmer.password)).status).toBe(200)
  })

  test('register is limited per IP', async () => {
    for (let i = 0; i < 20; i++) expect((await register({})).status).toBe(400)
    expect((await register(farmer)).status).toBe(429)
  })
})

describe('/me', () => {
  test('returns the signed-in user', async () => {
    const res = await getMe(await tokenFor(farmer))
    expect(res.status).toBe(200)
    expect(res.body.user.phone).toBe(farmer.phone)
    expect(res.body.user.passwordHash).toBeUndefined()
  })

  test('401 without a token, or with a bad, expired or forged one', async () => {
    const { body } = await register(farmer)
    const sub = body.user._id
    const expired = jwt.sign({ sub, exp: 1 }, process.env.JWT_SECRET)
    const forged = jwt.sign({ sub, role: 'admin' }, 'some-other-secret-of-32-characters!')

    expect((await request(app).get('/api/auth/me')).status).toBe(401)
    for (const token of ['garbage', expired, forged]) expect((await getMe(token)).status).toBe(401)

    await User.deleteMany({})
    expect((await getMe(body.token)).status).toBe(401)
  })

  test('PATCH changes language and profile fields', async () => {
    const res = await patchMe(await tokenFor(farmer), { language: 'hi', village: 'Sonkatch', crops: ['onion'] })
    expect(res.status).toBe(200)
    expect(res.body.user).toMatchObject({ language: 'hi', village: 'Sonkatch', crops: ['onion'], district: 'Dewas' })
  })

  test('PATCH of a GSTIN keeps the business name', async () => {
    const res = await patchMe(await tokenFor(buyer), { business: { gstin: '23ABCDE1234F1Z5' } })
    expect(res.body.user.business).toEqual({ name: 'Test Traders', gstin: '23ABCDE1234F1Z5' })
  })

  test('PATCH lets an FPO set its organisation name; a blank one keeps it', async () => {
    const token = await tokenFor(fpo)
    expect((await patchMe(token, { fpo: { name: 'New Name FPO' } })).body.user.fpo.name).toBe('New Name FPO')
    expect((await patchMe(token, { fpo: { name: '' }, village: 'Sonkatch' })).body.user.fpo.name).toBe('New Name FPO')
  })

  test.each([
    ['role', { role: 'admin' }],
    ['phone', { phone: '9555555555' }],
    ['password hash', { passwordHash: 'x' }],
    ['buyer fields as a farmer', { business: { name: 'X Co' } }],
    ['nothing', {}],
  ])('PATCH rejects %s', async (name, body) => {
    const token = await tokenFor(farmer)
    expect((await patchMe(token, body)).status).toBe(400)
    expect((await getMe(token)).body.user.role).toBe('farmer')
  })

  test('PATCH needs a token', async () => {
    expect((await request(app).patch('/api/auth/me').send({ language: 'hi' })).status).toBe(401)
  })
})

describe('requireRole', () => {
  // No real route needs a role yet, so mount one here
  const guarded = express()
  guarded.get('/farmers-only', requireAuth, requireRole('farmer', 'fpo'), (req, res) => res.json({ ok: true }))
  guarded.use(errorHandler)

  const visit = (token) => request(guarded).get('/farmers-only').set('Authorization', `Bearer ${token}`)

  test('allows a listed role, 403 for others, 401 when signed out', async () => {
    expect((await visit(await tokenFor(farmer))).status).toBe(200)

    const res = await visit(await tokenFor(buyer))
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('FORBIDDEN')

    expect((await request(guarded).get('/farmers-only')).status).toBe(401)
  })
})
