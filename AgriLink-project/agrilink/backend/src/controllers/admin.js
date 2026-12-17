import { env } from '../config/env.js'
import * as admin from '../services/admin.js'
import { modelInfo } from '../services/modelInfo.js'
import { runPriceSync } from '../services/priceSync.js'
import { ApiError } from '../utils/ApiError.js'

export const metrics = async (req, res) => res.json(await admin.metrics())
export const model = async (req, res) => res.json(await modelInfo())
export const sync = async (req, res) => res.json(await runPriceSync())

export const users = async (req, res) => res.json(await admin.listUsers(req.filters))
export const userUpdate = async (req, res) => res.json({ user: await admin.setBlocked(req.params.id, req.body.blocked) })

export const listings = async (req, res) => res.json(await admin.listListings(req.filters))
export const orders = async (req, res) => res.json(await admin.listOrders(req.filters))
export const notifications = async (req, res) => res.json(await admin.listNotifications(req.filters))

export const mandis = async (req, res) => res.json({ mandis: await admin.listMandis() })
export const mandiCreate = async (req, res) => res.status(201).json({ mandi: await admin.createMandi(req.body) })
export const mandiUpdate = async (req, res) => res.json({ mandi: await admin.updateMandi(req.params.slug, req.body) })

export const commodities = async (req, res) => res.json({ commodities: await admin.listCommodities() })
export const commodityCreate = async (req, res) => res.status(201).json({ commodity: await admin.createCommodity(req.body) })
export const commodityUpdate = async (req, res) => res.json({ commodity: await admin.updateCommodity(req.params.slug, req.body) })

export async function resetDemoData(req, res) {
  if (env.NODE_ENV === 'production') throw new ApiError(403, 'FORBIDDEN', 'Reset is disabled in production')
  // Loaded on demand: it reads the frontend's sample data, which a deployed server may not have
  const { resetDemo } = await import('../../scripts/reset.js')
  res.json({ reset: true, counts: await resetDemo() })
}
