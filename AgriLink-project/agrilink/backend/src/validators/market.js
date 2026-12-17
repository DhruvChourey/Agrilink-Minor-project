import { z } from 'zod'
import { slug, latLng } from './prices.js'

const rupees = z.number().int('must be a whole number of rupees').positive().max(10_000_000)
const quantity = z.number().positive().max(100000)
const grade = z.enum(['A', 'B', 'C'])
const note = z.string().trim().max(500)
const readyFrom = z.coerce.date()
const hasSomething = (v) => Object.keys(v).length > 0

export const listingBody = z.strictObject({
  commodity: slug,
  quantity,
  grade,
  floorPrice: rupees,
  note: note.optional(),
  readyFrom: readyFrom.optional(),
  pickup: z
    .strictObject({
      village: z.string().trim().min(2).max(80),
      district: z.string().trim().min(2).max(80),
      location: latLng.optional(),
    })
    .optional(),
})

// Either edit the lot, or cancel it
export const listingPatch = z.union(
  [
    z.strictObject({ status: z.literal('CANCELLED') }),
    z
      .strictObject({ quantity: quantity.optional(), grade: grade.optional(), floorPrice: rupees.optional(), note: note.optional(), readyFrom: readyFrom.optional() })
      .refine(hasSomething),
  ],
  { error: 'send either {"status":"CANCELLED"} or fields to change: quantity, grade, floorPrice, note, readyFrom' },
)

export const listingQuery = z.object({
  commodity: slug.optional(),
  grade: grade.optional(),
  status: z.enum(['OPEN', 'SOLD', 'CANCELLED']).optional(),
  mine: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  radiusKm: z.coerce.number().positive().max(2000).optional(),
  near: z
    .string()
    .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, 'must be lat,lng')
    .transform((v) => v.split(',').map(Number))
    .refine(([lat, lng]) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180, 'is out of range')
    .optional(),
  sort: z.enum(['new', 'floor', 'floor_desc', 'qty', 'near']).default('new'),
  limit: z.coerce.number().int().min(1).max(100).default(50),
})

export const advisoryQuery = z.object({
  commodity: slug,
  grade: grade.default('A'),
  quantity: z.coerce.number().positive().max(100000).default(20),
})

export const bidBody = z.strictObject({ bidPrice: rupees })

const alertFields = { commodity: slug, mandi: slug, op: z.enum(['>', '<']), price: rupees }
export const alertBody = z.strictObject(alertFields)
export const alertPatch = z
  .strictObject(alertFields)
  .partial()
  .extend({ on: z.boolean().optional() })
  .refine(hasSomething, 'Nothing to update')

export const notificationQuery = z.object({ channel: z.enum(['SMS', 'App']).optional() })
