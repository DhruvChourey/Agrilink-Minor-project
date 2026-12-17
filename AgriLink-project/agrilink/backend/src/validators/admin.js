import { z } from 'zod'
import { slug } from './prices.js'

const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}
const text = z.string().trim().min(2).max(80)
const hasSomething = (v) => Object.keys(v).length > 0

export const usersQuery = z.object({
  search: z.string().trim().max(60).optional(),
  role: z.enum(['farmer', 'fpo', 'buyer', 'admin']).optional(),
  blocked: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
  ...paging,
})
export const userPatch = z.strictObject({ blocked: z.boolean() })

export const listingsQuery = z.object({ status: z.enum(['OPEN', 'SOLD', 'CANCELLED']).optional(), commodity: slug.optional(), ...paging })
export const ordersQuery = z.object({ stage: z.coerce.number().int().min(0).max(3).optional(), ...paging })
export const logQuery = z.object({
  channel: z.enum(['SMS', 'App']).optional(),
  kind: z.enum(['bid', 'price', 'forecast', 'order', 'listing', 'system']).optional(),
  ...paging,
})

const mandi = {
  nameEn: text,
  nameHi: text,
  district: text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  feePct: z.number().min(0).max(0.1),
}
export const mandiBody = z.strictObject({ ...mandi, nameHi: mandi.nameHi.optional(), feePct: mandi.feePct.optional() })
export const mandiPatch = z
  .strictObject(mandi)
  .partial()
  .extend({ active: z.boolean().optional() })
  .refine(hasSomething, 'Nothing to update')
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), 'Send lat and lng together')

const commodity = { nameEn: text, nameHi: text, category: text, color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'must look like #1A2B3C') }
export const commodityBody = z.strictObject({ ...commodity, color: commodity.color.optional() })
export const commodityPatch = z.strictObject(commodity).partial().refine(hasSomething, 'Nothing to update')

// A typed confirmation, because this deletes everything
export const resetBody = z.strictObject({ confirm: z.literal('RESET', { error: 'send {"confirm":"RESET"}; this deletes all data' }) })
