import { z } from 'zod'

export const slug = z.string().trim().toLowerCase().regex(/^[a-z-]{2,40}$/, 'is not a valid id')
export const latLng = z.strictObject({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })

export const latestQuery = z.object({ commodity: slug })

export const seriesQuery = z.object({ commodity: slug, mandi: slug })

export const historyQuery = seriesQuery.extend({ days: z.coerce.number().int().min(2).max(365).default(60) })

export const snapshotQuery = z.object({ days: z.coerce.number().int().min(2).max(90).default(60) })

export const bestMandiBody = z.strictObject({
  commodity: slug,
  quantity: z.number().positive().max(100000),
  ratePerKm: z.number().positive().max(500).default(28),
  useForecast: z.boolean().default(false),
  from: latLng.optional(),
})
