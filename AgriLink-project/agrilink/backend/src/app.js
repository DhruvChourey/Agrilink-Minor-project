import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import morgan from 'morgan'
import { env } from './config/env.js'
import health from './routes/health.js'
import auth from './routes/auth.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

export const app = express()

app.use(helmet())
app.use(cors({ origin: env.CORS_ORIGIN }))
if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'))
app.use(express.json({ limit: '100kb' }))

app.use('/health', health)
app.use('/api/auth', auth)

app.use(notFound)
app.use(errorHandler)
