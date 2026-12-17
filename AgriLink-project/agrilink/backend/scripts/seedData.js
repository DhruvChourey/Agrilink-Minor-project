// Turns the frontend sample data into database documents. No database access here.
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { COMMODITIES, MANDIS, HISTORY, DAYS, SEED } from '../../frontend/src/lib/data.js'
import { istDay, addDays } from '../src/utils/dates.js'

export const DEMO_LOGINS = {
  farmer: { phone: '9827041234', password: 'farmer123' },
  buyer: { phone: '9893012345', password: 'buyer123' },
  admin: { email: 'admin@agrilink.in', password: 'admin123' },
}

const id = () => new mongoose.Types.ObjectId()
const point = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] })

// Approximate village coordinates [lng, lat]; data.js does not have them
const VILLAGES = {
  Bisalkhedi: [76.12, 22.98],
  Sonkatch: [76.35, 22.975],
  Tarana: [76.033, 23.333],
  Ashta: [76.722, 23.017],
  Shujalpur: [76.717, 23.4],
  Mhow: [75.76, 22.553],
}

// People named in data.js. Only those with a password can sign in; phones 90000000xx are dummies.
const FARMERS = [
  { name: SEED.user.name, role: 'farmer', village: 'Bisalkhedi', district: 'Dewas', crops: SEED.user.crops, ...DEMO_LOGINS.farmer },
  { name: 'Sunita Verma', role: 'farmer', village: 'Tarana', district: 'Ujjain', crops: ['tomato'], phone: '9000000001' },
  { name: 'Govind Singh', role: 'farmer', village: 'Shujalpur', district: 'Shajapur', crops: ['onion'], phone: '9000000002' },
  { name: 'Rekha Bai', role: 'farmer', village: 'Mhow', district: 'Indore', crops: ['wheat'], phone: '9000000003' },
  { name: 'Kisan Shakti FPO', role: 'fpo', village: 'Sonkatch', district: 'Dewas', crops: ['potato', 'wheat'], phone: '9000000004' },
  { name: 'Malwa Agro FPO', role: 'fpo', village: 'Ashta', district: 'Sehore', crops: ['soybean'], phone: '9000000005' },
]

const BUYERS = [
  { name: 'Shree Ganesh Traders', city: 'Indore', ...DEMO_LOGINS.buyer },
  { name: 'FreshKart Retail', city: 'Bhopal', phone: '9000000011' },
  { name: 'Mahakal Sabzi Co.', city: 'Ujjain', phone: '9000000012' },
  { name: 'Annapurna Flour Mills', city: 'Indore', phone: '9000000013' },
  { name: 'Ruchi Oils', city: 'Indore', phone: '9000000014' },
]

// ORD-504 in data.js points to a listing that is not in its list, so add it and its winning bid
const PAST_LISTING = { id: 'LST-1022', farmer: 'Kisan Shakti FPO', village: 'Sonkatch, Dewas', cid: 'wheat', qty: 40, grade: 'A', floor: 2380, status: 'SOLD', note: 'Sharbati, cleaned' }
const PAST_BID = { id: 'BID-3250', lid: 'LST-1022', buyer: 'Annapurna Flour Mills', price: 2410, status: 'ACCEPTED' }

// data.js has display strings ("09:42", "Yesterday"); store real times as hours before now
const HOURS_AGO = {
  'LST-1022': 13 * 24,
  'LST-1031': 6 * 24 + 6,
  'LST-1038': 3 * 24 + 6,
  'LST-1039': 2 * 24 + 6,
  'LST-1040': 2 * 24 + 5,
  'LST-1042': 24 + 6,
  'LST-1043': 24 + 5,
  'LST-1044': 7,
  'LST-1045': 6,
  'BID-3250': 12 * 24 + 3,
  'BID-3270': 6 * 24 + 2,
  'BID-3290': 24 + 2,
  'BID-3295': 24,
  'BID-3298': 3,
  'BID-3301': 1,
  N1: 1,
  N2: 4,
  N3: 4.1,
  N4: 4 * 24,
}

// Hours before now for each stage an order has reached
const STAGE_HOURS_AGO = {
  'ORD-504': [12 * 24, 11 * 24, 10 * 24, 9 * 24],
  'ORD-509': [6 * 24 + 1, 4 * 24, 3 * 24],
}

export async function buildSeedData(now = new Date()) {
  const ago = (hours) => new Date(now.getTime() - hours * 60 * 60 * 1000)

  const commodities = COMMODITIES.map((c) => ({ _id: id(), slug: c.id, nameEn: c.en, nameHi: c.hi, category: c.category, unit: 'quintal', color: c.color }))
  const mandis = MANDIS.map((m) => ({ _id: id(), slug: m.id, nameEn: m.en, nameHi: m.hi, district: m.district, state: 'MP', location: point(m.lng, m.lat), feePct: m.fee, active: true }))
  const commodityId = Object.fromEntries(commodities.map((c) => [c.slug, c._id]))
  const mandiId = Object.fromEntries(mandis.map((m) => [m.slug, m._id]))

  const today = istDay(now)
  const mandiprices = COMMODITIES.flatMap((c) =>
    MANDIS.flatMap((m) =>
      HISTORY[c.id][m.id].map((p, i) => ({
        mandiId: mandiId[m.id],
        commodityId: commodityId[c.id],
        date: addDays(today, i - (DAYS - 1)),
        minPrice: p.min,
        maxPrice: p.max,
        modalPrice: p.modal,
        arrivals: p.arrivals,
        filled: false,
        source: 'seed',
      })),
    ),
  )

  const hash = (password) => (password ? bcrypt.hash(password, 10) : undefined)

  const farmers = await Promise.all(
    FARMERS.map(async ({ password, ...f }) => ({
      _id: id(),
      ...f,
      passwordHash: await hash(password),
      location: point(...VILLAGES[f.village]),
      ...(f.role === 'fpo' && { fpo: { name: f.name } }),
    })),
  )
  farmers[0].alerts = SEED.alerts.map((a) => ({ commodityId: commodityId[a.cid], mandiId: mandiId[a.mid], op: a.op, price: a.price, on: a.on }))

  const buyers = await Promise.all(
    BUYERS.map(async ({ password, city, ...b }) => ({
      _id: id(),
      ...b,
      role: 'buyer',
      district: city,
      business: { name: b.name, city },
      passwordHash: await hash(password),
    })),
  )

  const admin = { _id: id(), name: 'AgriLink Admin', email: DEMO_LOGINS.admin.email, role: 'admin', passwordHash: await hash(DEMO_LOGINS.admin.password) }

  const users = [...farmers, ...buyers, admin]
  const user = Object.fromEntries(users.map((u) => [u.name, u]))

  const listings = [PAST_LISTING, ...SEED.listings].map((l) => {
    const [village, district] = l.village.split(', ')
    const createdAt = ago(HOURS_AGO[l.id])
    return {
      _id: id(),
      code: l.id,
      farmerId: user[l.farmer]._id,
      commodityId: commodityId[l.cid],
      quantity: l.qty,
      grade: l.grade,
      floorPrice: l.floor,
      note: l.note,
      photos: [],
      readyFrom: istDay(createdAt),
      pickup: { village, district, location: point(...VILLAGES[village]) },
      status: l.status,
      createdAt,
    }
  })
  const listing = Object.fromEntries(listings.map((l) => [l.code, l]))

  const bids = [PAST_BID, ...SEED.bids].map((b) => ({
    _id: id(),
    code: b.id,
    listingId: listing[b.lid]._id,
    buyerId: user[b.buyer]._id,
    bidPrice: b.price,
    status: b.status,
    createdAt: ago(HOURS_AGO[b.id]),
  }))

  const orders = SEED.orders.map((o) => {
    const l = listing[o.lid]
    const bid = bids.find((b) => b.listingId === l._id && b.status === 'ACCEPTED')
    const history = STAGE_HOURS_AGO[o.id].map((hours, stage) => ({ stage, at: ago(hours), by: l.farmerId }))
    return {
      _id: id(),
      code: o.id,
      listingId: l._id,
      bidId: bid._id,
      farmerId: l.farmerId,
      buyerId: bid.buyerId,
      commodityId: l.commodityId,
      quantity: o.qty,
      finalPrice: o.price,
      totalAmount: o.qty * o.price,
      stage: o.stage,
      stageHistory: history,
      createdAt: history[0].at,
    }
  })

  const notifications = SEED.notifications.map((n) => ({
    userId: farmers[0]._id,
    kind: n.kind,
    channel: n.ch,
    text: n.text,
    sentAt: ago(HOURS_AGO[n.id]),
    read: false,
  }))

  return { commodities, mandis, users, mandiprices, listings, bids, orders, notifications }
}
