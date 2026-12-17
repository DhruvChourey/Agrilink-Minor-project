import { Schema, model, pointSchema, ref, rupees, createdAtOnly } from './common.js'

export const ROLES = ['farmer', 'fpo', 'buyer', 'admin']

const alertSchema = new Schema({
  commodityId: ref('Commodity'),
  mandiId: ref('Mandi'),
  op: { type: String, enum: ['>', '<'], required: true },
  price: { ...rupees, required: true },
  on: { type: Boolean, default: true },
  lastSentAt: Date,
})

const businessSchema = new Schema(
  { name: String, type: { type: String }, city: String, gstin: String, apmcLicence: String },
  { _id: false },
)

const fpoSchema = new Schema({ name: String, regNo: String, members: { type: Number, min: 0 } }, { _id: false })

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    // Farmers, FPOs and buyers sign in with phone + password
    phone: {
      type: String,
      match: [/^[6-9]\d{9}$/, 'phone must be a 10 digit Indian mobile number'],
      required() { return this.role !== 'admin' },
    },
    // Admins sign in with email + password
    email: { type: String, lowercase: true, trim: true, required() { return this.role === 'admin' } },
    passwordHash: { type: String, select: false },
    role: { type: String, enum: ROLES, required: true },
    language: { type: String, enum: ['hi', 'en'], default: 'en' },
    district: String,
    village: String,
    location: { type: pointSchema },
    crops: [String], // commodity slugs
    business: { type: businessSchema },
    fpo: { type: fpoSchema },
    alerts: [alertSchema],
    blocked: { type: Boolean, default: false }, // set by an admin: no sign-in, tokens refused
    lastActiveAt: Date,
  },
  createdAtOnly,
)

// sparse: admins have no phone and everyone else has no email
userSchema.index({ phone: 1 }, { unique: true, sparse: true })
userSchema.index({ email: 1 }, { unique: true, sparse: true })
userSchema.index({ location: '2dsphere' })

userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash
    return ret
  },
})

export const User = model('User', userSchema)
