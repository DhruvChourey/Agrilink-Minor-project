import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { app } from '../src/app.js'
import { connectDb, disconnectDb } from '../src/db.js'
import { parseEnv } from '../src/config/env.js'

let mongo

beforeAll(async () => {
  mongo = await MongoMemoryServer.create()
  await connectDb(mongo.getUri())
}, 120000)

afterAll(async () => {
  await disconnectDb()
  await mongo.stop()
})

describe('app', () => {
  test('GET /health reports the database', async () => {
    const res = await request(app).get('/health')
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true, db: 'up' })
  })

  test('unknown routes use the error shape', async () => {
    const res = await request(app).get('/nope')
    expect(res.status).toBe(404)
    expect(res.body.error.code).toBe('NOT_FOUND')
  })

  test('bad JSON is a 400, not a 500', async () => {
    const res = await request(app).post('/health').set('Content-Type', 'application/json').send('{oops')
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_JSON')
  })

  test('CORS allows only the configured origin, and helmet sets headers', async () => {
    const ok = await request(app).get('/health').set('Origin', 'http://localhost:5173')
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173')
    expect(ok.headers['x-content-type-options']).toBe('nosniff')

    const other = await request(app).get('/health').set('Origin', 'http://evil.example')
    expect(other.headers['access-control-allow-origin']).toBeUndefined()
  })
})

describe('env validation', () => {
  const good = { MONGODB_URI: 'mongodb://localhost/x', JWT_SECRET: 'x'.repeat(32) }

  test('fills defaults', () => {
    expect(parseEnv(good)).toMatchObject({ PORT: 4000, ML_ENABLED: false, CORS_ORIGIN: ['http://localhost:5173'] })
  })

  test('rejects the placeholder URI and a short secret', () => {
    const placeholder = 'mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/agrilink_db'
    expect(() => parseEnv({ ...good, MONGODB_URI: placeholder })).toThrow('placeholder')
    expect(() => parseEnv({ ...good, JWT_SECRET: 'change-me' })).toThrow('JWT_SECRET')
  })
})
