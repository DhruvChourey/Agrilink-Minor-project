import { rateLimit, MemoryStore } from 'express-rate-limit'
import { ApiError } from '../utils/ApiError.js'

const MINUTE = 60 * 1000
const stores = []

function limiter({ message, ...options }) {
  const store = new MemoryStore()
  stores.push(store)
  return rateLimit({
    store,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(429, 'RATE_LIMITED', message)),
    ...options,
  })
}

// Sign-in limits count failures only
export const loginByIp = limiter({
  windowMs: 60 * MINUTE,
  limit: 20,
  skipSuccessfulRequests: true,
  message: 'Too many failed sign-ins. Try again in an hour.',
})

// Runs after validation, so req.body.identifier is already trimmed and lower case
export const loginByIdentifier = limiter({
  windowMs: 15 * MINUTE,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => req.body.identifier,
  message: 'Too many failed sign-ins for this account. Try again in 15 minutes.',
})

export const registerByIp = limiter({
  windowMs: 60 * MINUTE,
  limit: 20,
  message: 'Too many sign-up attempts. Try again in an hour.',
})

// For tests
export const resetRateLimits = () => Promise.all(stores.map((store) => store.resetAll()))
