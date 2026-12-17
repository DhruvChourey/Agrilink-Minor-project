// Turns server answers into the shapes the screens already draw
import { api } from './api.js'
import { hydrate, COMMODITIES, MANDIS, shortDate } from './data.js'

export const uiRole = (role) => (role === 'fpo' ? 'farmer' : role)

export const toUser = (u) => ({
  id: u._id,
  name: u.name,
  displayName: u.business?.name || u.fpo?.name || u.name,
  phone: u.phone ? `${u.phone.slice(0, 5)} ${u.phone.slice(5)}` : '',
  email: u.email,
  role: u.role,
  village: u.village ?? '',
  district: u.district ?? '',
  city: u.business?.city ?? '',
  crops: u.crops?.length ? u.crops : ['onion'],
  hasLocation: Boolean(u.location?.coordinates?.length),
})

// The mandi distances are measured from when a profile has no coordinates
export const homeMandi = (user) =>
  MANDIS.find((m) => m.district === user.district) ?? MANDIS.find((m) => m.en === user.city) ?? MANDIS.find((m) => m.id === 'indore') ?? MANDIS[0]

export const originOf = (user) => {
  if (user.hasLocation) return undefined
  const { lat, lng } = homeMandi(user)
  return { lat, lng }
}

// Market data for every screen, with road distance from this person
export async function loadPrices(user) {
  const snap = await api('/prices/snapshot?days=60')
  let km = {}
  if (user.role !== 'admin' && snap.commodities.length) {
    const body = { commodity: snap.commodities[0].slug, quantity: 20, from: originOf(user) }
    const ranked = await api('/prices/best-mandi', { method: 'POST', body }).catch(() => null)
    if (ranked) km = Object.fromEntries(ranked.results.map((r) => [r.mandi, r.km]))
  }
  hydrate(snap, km)
}

const midnight = (d) => new Date(d).setHours(0, 0, 0, 0)
const dayOffset = (d) => Math.round((midnight(d) - midnight(new Date())) / 86400000)

export function when(date) {
  const d = new Date(date)
  const offset = dayOffset(d)
  if (offset === 0) return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  return offset === -1 ? 'Yesterday' : shortDate(d)
}

const toListing = (l, userId) => ({
  id: l.code,
  cid: l.commodity.slug,
  qty: l.quantity,
  grade: l.grade,
  floor: l.floorPrice,
  note: l.note ?? '',
  status: l.status,
  village: [l.pickup?.village, l.pickup?.district].filter(Boolean).join(', '),
  km: l.distanceKm,
  farmer: l.farmer?.name ?? '',
  isFpo: l.farmer?.role === 'fpo',
  mine: l.farmer?._id === userId,
  created: dayOffset(l.createdAt),
  bidCount: l.bidCount,
  topBid: l.topBid ?? 0,
})

const toBid = (b, lid) => ({
  id: b.code,
  lid,
  buyer: b.buyer?.business?.name || b.buyer?.name || 'Buyer',
  city: b.buyer?.business?.city ?? '',
  price: b.bidPrice,
  status: b.status,
  at: when(b.createdAt),
})

const toOrder = (o, userId) => ({
  id: o.code,
  oid: o._id,
  lid: o.listing?.code ?? '',
  cid: o.commodity.slug,
  qty: o.quantity,
  price: o.finalPrice,
  buyer: o.buyer?.business?.name || o.buyer?.name || 'Buyer',
  farmer: o.farmer?.name ?? '',
  mine: o.farmer?._id === userId,
  stage: o.stage,
  created: dayOffset(o.createdAt),
  stageAt: (o.stageHistory ?? []).map((h) => shortDate(h.at)),
})

const toNotification = (n) => ({
  id: n._id,
  kind: n.kind,
  text: n.text,
  ch: n.channel,
  at: when(n.sentAt),
  read: n.read,
  orderId: n.meta?.orderId,
})

// Listings, bids, orders, notifications and alerts for the signed-in person
export async function loadBusiness(user) {
  const { lat, lng } = homeMandi(user)
  const near = `near=${lat},${lng}`
  const [open, mine, orders, notes, alerts] = await Promise.all([
    api(`/listings?limit=100&${near}`),
    uiRole(user.role) === 'farmer' ? api(`/listings?mine=true&limit=100&${near}`) : { listings: [] },
    api('/orders'),
    api('/notifications'),
    user.role === 'admin' ? { alerts: [] } : api('/alerts'),
  ])
  // Only a lot's owner sees all its bids, so those need one call each
  const details = await Promise.all(mine.listings.map((l) => api(`/listings/${l.code}`)))

  const crops = new Set(COMMODITIES.map((c) => c.id))
  const mandis = new Set(MANDIS.map((m) => m.id))
  const known = (slug) => crops.has(slug)
  const all = new Map([...open.listings, ...mine.listings].map((l) => [l.code, l]))
  return {
    listings: [...all.values()].filter((l) => known(l.commodity.slug)).map((l) => toListing(l, user.id)),
    bids: details.flatMap((d) => d.bids.map((b) => toBid(b, d.listing.code))),
    orders: orders.orders.filter((o) => known(o.commodity.slug)).map((o) => toOrder(o, user.id)),
    notifications: notes.notifications.map(toNotification),
    alerts: alerts.alerts
      .filter((a) => known(a.commodity) && mandis.has(a.mandi))
      .map((a) => ({ id: a.id, cid: a.commodity, mid: a.mandi, op: a.op, price: a.price, on: a.on })),
  }
}

// Sample data marks ownership by name; server data by id
export const isMine = (item, user) => item.mine ?? item.farmer === user.name
