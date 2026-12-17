import { User } from '../models/index.js'
import { verifyToken, blockedError } from '../services/auth.js'
import { ApiError } from '../utils/ApiError.js'

const unauthenticated = (message) => new ApiError(401, 'UNAUTHENTICATED', message)

export async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('authorization') ?? '').split(' ')
  if (scheme !== 'Bearer' || !token) throw unauthenticated('Sign in to continue')

  let claims
  try {
    claims = verifyToken(token)
  } catch {
    throw unauthenticated('Your session is invalid or has expired. Sign in again.')
  }

  // Read the user each time, so a deleted account stops working at once
  req.user = await User.findById(claims.sub)
  if (!req.user) throw unauthenticated('This account no longer exists')
  if (req.user.blocked) throw blockedError()
  // Written at most every 10 minutes
  if (!req.user.lastActiveAt || Date.now() - req.user.lastActiveAt > 10 * 60 * 1000) {
    await User.updateOne({ _id: req.user._id }, { lastActiveAt: new Date() })
  }
  next()
}

// Public routes: signed out is fine, but a token that is sent must be valid
export const optionalAuth = (req, res, next) => (req.get('authorization') ? requireAuth(req, res, next) : next())

// Use after requireAuth
export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : next(new ApiError(403, 'FORBIDDEN', 'Your account cannot do this'))
