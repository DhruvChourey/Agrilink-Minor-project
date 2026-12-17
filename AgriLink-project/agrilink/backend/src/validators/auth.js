import { z } from 'zod'

const PHONE = /^[6-9]\d{9}$/
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

// Forms send '' for a field left empty
const blankToUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v)
const optional = (schema) => z.preprocess(blankToUndefined, schema.optional()).optional()

const text = z.string().trim().min(2, 'must be at least 2 characters').max(80, 'is too long')
const phone = z.string().trim().regex(PHONE, 'must be a 10 digit Indian mobile number')
const password = z
  .string()
  .min(6, 'must be at least 6 characters')
  .refine((v) => Buffer.byteLength(v) <= 72, 'is too long') // bcrypt ignores anything past 72 bytes
const language = z.enum(['hi', 'en'])
const crops = z.array(z.string().regex(/^[a-z-]{2,40}$/, 'is not a crop id')).max(20)

const business = {
  name: text,
  type: optional(z.string().trim().max(40)),
  city: optional(z.string().trim().max(80)),
  gstin: optional(z.string().trim().toUpperCase().regex(GSTIN, 'is not a valid GSTIN')),
  apmcLicence: optional(z.string().trim().max(60)),
}

// Organisation details of an FPO
const fpo = z.strictObject({
  name: optional(z.string().trim().max(80)),
  regNo: optional(z.string().trim().max(40)),
  members: optional(z.coerce.number().int().min(1).max(1_000_000)),
})

const account = { name: text, phone, password, language: language.optional(), crops: crops.optional() }

// strictObject: an unexpected field is an error, so nobody can slip in extra data
export const registerSchema = z.discriminatedUnion(
  'role',
  [
    z.strictObject({ ...account, role: z.literal('farmer'), village: text, district: text }),
    z.strictObject({ ...account, role: z.literal('fpo'), village: text, district: text, fpo: fpo.optional() }),
    z.strictObject({ ...account, role: z.literal('buyer'), business: z.strictObject(business) }),
  ],
  { error: 'must be farmer, fpo or buyer' },
)

export const loginSchema = z.strictObject({
  identifier: z.string().trim().toLowerCase().min(1, 'is required').max(120),
  password: z.string().min(1, 'is required').max(200),
})

const common = { name: text.optional(), language: language.optional() }
const farmer = { ...common, village: text.optional(), district: text.optional(), crops: crops.optional() }

// What each role may change about itself. Phone, email, role and password are not here.
const PROFILE = {
  farmer,
  fpo: { ...farmer, fpo: fpo.optional() },
  buyer: {
    ...common,
    district: text.optional(),
    crops: crops.optional(),
    business: z.strictObject({ ...business, name: text.optional() }).optional(),
  },
  admin: common,
}

export const profileSchema = (role) =>
  z.strictObject(PROFILE[role]).refine((v) => Object.keys(v).length > 0, 'Nothing to update')
