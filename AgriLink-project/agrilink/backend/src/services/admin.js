import { User, Commodity, Mandi, MandiPrice, Listing, Bid, Order, Notification } from '../models/index.js'
import { STAGES } from '../models/Order.js'
import { ApiError } from '../utils/ApiError.js'
import { istDay, addDays } from '../utils/dates.js'
import { lastSync } from './priceSync.js'
import { modelInfo } from './modelInfo.js'
import { roadKm } from './osrm.js'
import { latestPrice } from './prices.js'

// The farm the Admin screen measures road distance from (Bisalkhedi, near Dewas)
const SAMPLE_FARM = [76.12, 22.98]

const countBy = async (Model, field, keys) => {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }])
  return Object.fromEntries(keys.map((key) => [key, rows.find((r) => r._id === key)?.count ?? 0]))
}

async function orderStats() {
  const rows = await Order.aggregate([{ $group: { _id: '$stage', count: { $sum: 1 }, value: { $sum: '$totalAmount' } } }])
  const of = (stage) => rows.find((r) => r._id === stage)
  return {
    orders: {
      total: rows.reduce((sum, r) => sum + r.count, 0),
      byStage: STAGES.map((name, stage) => ({ stage, name, count: of(stage)?.count ?? 0 })),
    },
    gmv: of(STAGES.length - 1)?.value ?? 0, // completed orders only
    tradeValue: rows.reduce((sum, r) => sum + r.value, 0), // every confirmed order
  }
}

async function tradesPerDay(now) {
  const today = istDay(now)
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6).toISOString().slice(0, 10))
  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: addDays(today, -7) } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, count: { $sum: 1 } } },
  ])
  return days.map((date) => ({ date, count: rows.find((r) => r._id === date)?.count ?? 0 }))
}

// For every mandi and crop: is the newest price real, interpolated, old or absent?
async function ingestion() {
  const [mandis, commodities, rows] = await Promise.all([
    Mandi.find({ active: true }).sort({ nameEn: 1 }).lean(),
    Commodity.find().sort({ nameEn: 1 }).lean(),
    MandiPrice.aggregate([
      { $sort: { mandiId: 1, commodityId: 1, date: -1 } },
      { $group: { _id: { mandi: '$mandiId', commodity: '$commodityId' }, date: { $first: '$date' }, filled: { $first: '$filled' } } },
    ]),
  ])
  const latest = new Map(rows.map((r) => [`${r._id.mandi}|${r._id.commodity}`, r]))
  const newest = rows.reduce((max, r) => (r.date > max ? r.date : max), new Date(0))
  const status = (row) => (!row ? 'missing' : row.date < newest ? 'stale' : row.filled ? 'filled' : 'ok')

  return {
    lastSync: lastSync(),
    latestPriceDate: rows.length ? newest : null,
    grid: mandis.map((m) => ({
      mandi: m.slug,
      nameEn: m.nameEn,
      crops: Object.fromEntries(commodities.map((c) => [c.slug, status(latest.get(`${m._id}|${c._id}`))])),
    })),
  }
}

export async function metrics(now = new Date()) {
  const [byRole, byStatus, pendingBids, blocked, orders, trades, ingest, model] = await Promise.all([
    countBy(User, 'role', ['farmer', 'fpo', 'buyer', 'admin']),
    countBy(Listing, 'status', ['OPEN', 'SOLD', 'CANCELLED']),
    Bid.countDocuments({ status: 'PENDING' }),
    User.countDocuments({ blocked: true }),
    orderStats(),
    tradesPerDay(now),
    ingestion(),
    modelInfo(),
  ])
  const total = (counts) => Object.values(counts).reduce((a, b) => a + b, 0)
  return {
    users: { total: total(byRole), byRole, blocked },
    listings: { total: total(byStatus), byStatus },
    pendingBids,
    ...orders,
    tradesPerDay: trades,
    ingestion: ingest,
    model,
  }
}

// Lists are paged: { <name>: [...], total, page, limit }
async function paged(name, Model, filter, { page, limit }, sort, shape) {
  const [docs, total] = await Promise.all([
    shape(Model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select('-__v')).lean(),
    Model.countDocuments(filter),
  ])
  return { [name]: docs, total, page, limit }
}

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PERSON = 'name role phone'

export function listUsers({ search, role, blocked, ...page }) {
  const filter = {}
  if (role) filter.role = role
  if (blocked !== undefined) filter.blocked = blocked ? true : { $ne: true }
  if (search) {
    const match = new RegExp(escapeRegex(search), 'i')
    filter.$or = ['name', 'phone', 'email', 'district', 'business.name', 'fpo.name'].map((field) => ({ [field]: match }))
  }
  return paged('users', User, filter, page, { createdAt: -1, _id: 1 }, (q) => q.select('-alerts -location'))
}

export async function setBlocked(id, blocked) {
  const user = /^[a-f\d]{24}$/i.test(id) && (await User.findById(id))
  if (!user) throw new ApiError(404, 'NOT_FOUND', 'User not found')
  if (user.role === 'admin') throw new ApiError(403, 'FORBIDDEN', 'An admin account cannot be blocked')
  user.blocked = blocked
  await user.save()
  return user
}

export async function listListings({ status, commodity, ...page }) {
  const filter = {}
  if (status) filter.status = status
  if (commodity) filter.commodityId = (await Commodity.findOne({ slug: commodity }))?._id ?? null
  return paged('listings', Listing, filter, page, { createdAt: -1 }, (q) =>
    q.populate('farmerId', PERSON).populate('commodityId', 'slug nameEn'),
  )
}

export function listOrders({ stage, ...page }) {
  return paged('orders', Order, stage === undefined ? {} : { stage }, page, { createdAt: -1 }, (q) =>
    q.populate('farmerId buyerId', PERSON).populate('commodityId', 'slug nameEn').populate('listingId', 'code'),
  )
}

export function listNotifications({ channel, kind, ...page }) {
  const filter = { ...(channel && { channel }), ...(kind && { kind }) }
  return paged('notifications', Notification, filter, page, { sentAt: -1 }, (q) => q.populate('userId', PERSON))
}

// --- master data ---

const toSlug = (name) => name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')

async function createNamed(Model, data) {
  const slug = toSlug(data.nameEn)
  if (slug.length < 2) throw new ApiError(400, 'VALIDATION_ERROR', 'nameEn: must be written in English letters')
  if (await Model.exists({ slug })) throw new ApiError(409, 'DUPLICATE', `${Model.modelName} "${slug}" already exists`)
  return Model.create({ ...data, slug, nameHi: data.nameHi ?? data.nameEn })
}

async function updateBySlug(Model, slug, changes) {
  const doc = await Model.findOneAndUpdate({ slug }, changes, { returnDocument: 'after', runValidators: true })
  if (!doc) throw new ApiError(404, 'NOT_FOUND', `${Model.modelName} "${slug}" not found`)
  return doc
}

const withPoint = ({ lat, lng, ...rest }) => (lat === undefined ? rest : { ...rest, location: { type: 'Point', coordinates: [lng, lat] } })

// Includes paused mandis, unlike the public list
export async function listMandis() {
  const mandis = await Mandi.find().sort({ nameEn: 1 }).select('-__v').lean()
  return Promise.all(mandis.map(async (m) => ({ ...m, km: (await roadKm(SAMPLE_FARM, m.location.coordinates)).km })))
}

export const createMandi = (body) => createNamed(Mandi, withPoint(body))
export function updateMandi(slug, body) {
  // The floor price advice and the dashboard are measured against Indore
  if (slug === 'indore' && body.active === false) throw new ApiError(409, 'REFERENCE_MANDI', 'Indore is the reference mandi and cannot be paused')
  return updateBySlug(Mandi, slug, withPoint(body))
}

export async function listCommodities() {
  const [commodities, indore] = await Promise.all([Commodity.find().sort({ nameEn: 1 }).select('-__v').lean(), Mandi.findOne({ slug: 'indore' })])
  return Promise.all(commodities.map(async (c) => ({ ...c, indoreModal: (indore && (await latestPrice(c._id, indore._id))?.modalPrice) ?? null })))
}

export const createCommodity = (body) => createNamed(Commodity, body)
export const updateCommodity = (slug, body) => updateBySlug(Commodity, slug, body)
