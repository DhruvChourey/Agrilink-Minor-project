import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import morgan from 'morgan'
import { env } from './config/env.js'
import health from './routes/health.js'
import auth from './routes/auth.js'
import prices from './routes/prices.js'
import listings from './routes/listings.js'
import { orders, notifications, alerts } from './routes/account.js'
import admin from './routes/admin.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

export const app = express()

app.use(helmet())
app.use(cors({ origin: env.CORS_ORIGIN }))
if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(express.json({ limit: '100kb' }))

app.use('/health', health)
app.use('/api/auth', auth)
app.use('/api', prices)
app.use('/api/listings', listings)
app.use('/api/orders', orders)
app.use('/api/notifications', notifications)
app.use('/api/alerts', alerts)
app.use('/api/admin', admin)

app.use(notFound)
app.use(errorHandler)
