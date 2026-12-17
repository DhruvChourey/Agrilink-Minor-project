import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'

const ROUNDS = 10
// Compared against when the account does not exist, so both failures take the same time
const DUMMY_HASH = bcrypt.hashSync('no-such-account', ROUNDS)

export const signToken = (user) =>
  jwt.sign({ role: user.role }, env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d', subject: String(user._id) })

export const blockedError = () => new ApiError(403, 'ACCOUNT_BLOCKED', 'This account has been blocked. Contact the administrator.')

export const verifyToken = (token) => jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] })

const phoneTaken = () => new ApiError(409, 'PHONE_TAKEN', 'An account with this mobile number already exists')

export async function register({ password, ...profile }) {
  if (await User.exists({ phone: profile.phone })) throw phoneTaken()
  const passwordHash = await bcrypt.hash(password, ROUNDS)
  try {
    return await User.create({ ...profile, passwordHash })
  } catch (err) {
    // Two sign-ups with the same number at the same moment
    if (err.code === 11000) throw phoneTaken()
    throw err
  }
}

export async function login({ identifier, password }) {
  const query = identifier.includes('@')
    ? { email: identifier, role: 'admin' }
    : { phone: identifier, role: { $ne: 'admin' } }
  const user = await User.findOne(query).select('+passwordHash')
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user?.passwordHash || !matches) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Wrong phone/email or password')
  // Told only to someone who knows the password
  if (user.blocked) throw blockedError()
  user.lastActiveAt = new Date()
  await User.updateOne({ _id: user._id }, { lastActiveAt: user.lastActiveAt })
  return user
}

export async function updateProfile(user, { business, fpo, ...fields }) {
  user.set(fields)
  // Field by field, so sending only a GSTIN keeps the business name (same for FPO details)
  for (const [group, values] of Object.entries({ business, fpo })) {
    for (const [key, value] of Object.entries(values ?? {})) {
      if (value !== undefined) user.set(`${group}.${key}`, value)
    }
  }
  return user.save()
}
