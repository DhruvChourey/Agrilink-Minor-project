import mongoose from 'mongoose'
import { Listing, Bid, Order, User } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { findByRef } from '../utils/findByRef.js'
import { istDay } from '../utils/dates.js'
import { inr } from '../utils/format.js'
import { getCommodity, getMandi, latestPrice } from './prices.js'
import { getForecast } from './forecast.js'
import { rankMandis, originFor } from './bestMandi.js'
import { estimateRoadKm } from './osrm.js'
import { nextCode, withCodeRetry } from './codes.js'
import { notify } from './notify.js'

const GRADE_FACTOR = { A: 1, B: 0.95, C: 0.88 }
const REFERENCE_MANDI = 'indore'
const round10 = (n) => Math.round(n / 10) * 10
const point = (p) => ({ type: 'Point', coordinates: [p.lng, p.lat] })
const isSame = (a, b) => String(a?._id ?? a) === String(b?._id ?? b)
const notOpen = () => new ApiError(409, 'LISTING_NOT_OPEN', 'This lot is no longer open')
const notYours = () => new ApiError(403, 'FORBIDDEN', 'This lot is not yours')
const belowFloor = (floor) => new ApiError(400, 'BID_BELOW_FLOOR', `Bid is below the farmer's floor price of ${inr(floor)}/qtl`)
const buyerName = (buyer) => buyer.business?.name || buyer.name

// Nothing is changed when a user is blocked: their lots and bids are filtered out when read,
// so unblocking brings everything back
const blockedIds = () => User.distinct('_id', { blocked: true })
const pendingFrom = (buyers) => ({ status: 'PENDING', buyerId: { $in: buyers } })

const POPULATE = [
  { path: 'commodityId', select: 'slug nameEn nameHi' },
  { path: 'farmerId', select: 'name role' }, // never the phone: browsing is public
]

function view(listing, extra) {
  const { commodityId, farmerId, __v, ...rest } = listing.toObject()
  return { ...rest, commodity: commodityId, farmer: farmerId, ...extra }
}

// Suggested floor range, and where the lot would earn most in a mandi
export async function advisory(user, { commodity, grade, quantity }) {
  const crop = await getCommodity(commodity)
  const mandi = await getMandi(REFERENCE_MANDI)
  const latest = await latestPrice(crop._id, mandi._id)
  if (!latest) throw new ApiError(404, 'NO_PRICE_DATA', 'No price for this crop yet')
  const { changePct, trend, note, advice, adviceNote } = await getForecast(crop._id, mandi._id)
  const base = latest.modalPrice * GRADE_FACTOR[grade]
  const from = await originFor(user)
  return {
    referenceMandi: mandi.slug,
    modal: latest.modalPrice,
    changePct,
    trend,
    advice,
    forecastNote: note ?? adviceNote ?? null,
    suggestedFloor: { min: round10(base * 0.97), max: round10(base * (1 + Math.max(advice ? changePct : 0, 0) / 200 + 0.01)) },
    bestMandi: from ? (await rankMandis({ commodity, quantity, from }))[0] : null,
  }
}

export async function createListing(user, input) {
  const crop = await getCommodity(input.commodity)
  const { village = user.village, district = user.district, location } = input.pickup ?? {}
  // The profile's coordinates belong to the profile's village only
  const coordinates = location ? point(location) : village === user.village ? user.location : undefined

  const listing = await withCodeRetry(async () =>
    Listing.create({
      code: await nextCode(Listing, 'LST'),
      farmerId: user._id,
      commodityId: crop._id,
      quantity: input.quantity,
      grade: input.grade,
      floorPrice: input.floorPrice,
      note: input.note,
      readyFrom: input.readyFrom ?? istDay(),
      pickup: { village, district, location: coordinates },
    }),
  )
  await notify(user._id, {
    kind: 'listing',
    text: `${listing.code} published: ${crop.nameEn}, ${listing.quantity} qtl, floor ${inr(listing.floorPrice)}/qtl`,
    meta: { listingId: listing._id },
  })

  // The lot is saved; missing advice must not turn that into an error
  const advice = await advisory(user, input).catch(() => null)
  return { listing: view(await listing.populate(POPULATE)), advisory: advice }
}

export async function listListings(viewer, q) {
  const filter = {}
  if (q.mine) {
    if (!viewer) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to see your listings')
    filter.farmerId = viewer._id
    if (q.status) filter.status = q.status
  } else {
    filter.status = q.status ?? 'OPEN'
  }
  if (q.commodity) filter.commodityId = (await getCommodity(q.commodity))._id
  if (q.grade) filter.grade = q.grade

  const blocked = await blockedIds()
  if (!q.mine) filter.$nor = [{ status: 'OPEN', farmerId: { $in: blocked } }]

  // near is lat,lng; stored points are [lng, lat]
  const origin = q.near ? [q.near[1], q.near[0]] : viewer?.location?.coordinates?.length ? [...viewer.location.coordinates] : null
  if (q.radiusKm) {
    if (!origin) throw new ApiError(400, 'LOCATION_REQUIRED', 'Send near=lat,lng together with radiusKm')
    filter['pickup.location'] = { $geoWithin: { $centerSphere: [origin, q.radiusKm / 6371] } }
  }

  const sort = { new: { createdAt: -1 }, floor: { floorPrice: 1 }, floor_desc: { floorPrice: -1 }, qty: { quantity: -1 }, near: { createdAt: -1 } }[q.sort]
  let query = Listing.find(filter).sort(sort).populate(POPULATE)
  if (q.sort !== 'near') query = query.limit(q.limit) // nearest-first is sorted below
  const listings = await query

  const stats = await Bid.aggregate([
    { $match: { listingId: { $in: listings.map((l) => l._id) }, status: 'PENDING', buyerId: { $nin: blocked } } },
    { $group: { _id: '$listingId', count: { $sum: 1 }, top: { $max: '$bidPrice' } } },
  ])
  const bids = new Map(stats.map((s) => [String(s._id), s]))

  const rows = listings.map((l) => {
    const to = l.pickup?.location?.coordinates
    return view(l, {
      bidCount: bids.get(String(l._id))?.count ?? 0,
      topBid: bids.get(String(l._id))?.top ?? null,
      // Estimate only: one OSRM call per lot would be too slow for a list
      distanceKm: origin && to?.length ? estimateRoadKm(origin, [...to]) : null,
    })
  })
  if (q.sort === 'near') rows.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
  return rows.slice(0, q.limit)
}

// The owner (and admin) sees every bid, a buyer only their own, others none
export async function getListing(viewer, ref) {
  const listing = await findByRef(Listing, ref, 'LST')
  const isAdmin = viewer?.role === 'admin'
  const blocked = await blockedIds()
  if (!isAdmin && listing.status === 'OPEN' && blocked.some((id) => isSame(id, listing.farmerId))) {
    throw new ApiError(404, 'NOT_FOUND', `Listing ${ref} not found`)
  }
  const seesAll = viewer && (isAdmin || isSame(viewer, listing.farmerId))
  const filter = seesAll ? (isAdmin ? {} : { $nor: [pendingFrom(blocked)] }) : viewer?.role === 'buyer' ? { buyerId: viewer._id } : null
  const bids = filter
    ? await Bid.find({ ...filter, listingId: listing._id })
        .sort({ bidPrice: -1 })
        .populate('buyerId', 'name business.name business.city')
        .lean()
    : []
  return {
    listing: view(await listing.populate(POPULATE)),
    bids: bids.map(({ buyerId, __v, ...bid }) => ({ ...bid, buyer: buyerId })),
  }
}

async function cancel(listing) {
  let dropped = []
  await mongoose.connection.transaction(async (session) => {
    const done = await Listing.findOneAndUpdate({ _id: listing._id, status: 'OPEN' }, { status: 'CANCELLED' }, { session })
    if (!done) throw notOpen()
    dropped = await Bid.find({ listingId: listing._id, status: 'PENDING' }).session(session).lean()
    await Bid.updateMany({ listingId: listing._id, status: 'PENDING' }, { status: 'REJECTED' }, { session })
  })
  for (const bid of dropped) {
    await notify(bid.buyerId, { kind: 'listing', text: `${listing.code} was cancelled by the farmer; your bid ${bid.code} is closed`, meta: { listingId: listing._id } })
  }
}

export async function updateListing(user, ref, changes) {
  const listing = await findByRef(Listing, ref, 'LST')
  if (!isSame(listing.farmerId, user)) throw notYours()

  if (changes.status === 'CANCELLED') {
    await cancel(listing)
  } else {
    const updated = await Listing.findOneAndUpdate(
      { _id: listing._id, status: 'OPEN' },
      { $set: changes, $inc: { __v: 1 } },
      { runValidators: true },
    )
    if (!updated) throw notOpen()
  }
  return view(await (await Listing.findById(listing._id)).populate(POPULATE))
}

export async function placeBid(buyer, ref, { bidPrice }) {
  const listing = await findByRef(Listing, ref, 'LST')
  if (isSame(listing.farmerId, buyer)) throw new ApiError(403, 'FORBIDDEN', 'You cannot bid on your own lot')
  if (await User.exists({ _id: listing.farmerId, blocked: true })) throw notOpen()

  let bid
  await withCodeRetry(() =>
    mongoose.connection.transaction(async (session) => {
      // The write on the listing makes a bid and an accept of the same lot take turns
      const open = await Listing.findOneAndUpdate({ _id: listing._id, status: 'OPEN' }, { $inc: { __v: 1 } }, { session })
      if (!open) throw notOpen()
      if (bidPrice < open.floorPrice) throw belowFloor(open.floorPrice)
      ;[bid] = await Bid.create(
        [{ code: await nextCode(Bid, 'BID', session), listingId: listing._id, buyerId: buyer._id, bidPrice }],
        { session },
      )
    }),
  )

  const crop = await listing.populate('commodityId', 'nameEn')
  await notify(listing.farmerId._id ?? listing.farmerId, {
    kind: 'bid',
    sms: true,
    text: `New bid ${inr(bidPrice)}/qtl on ${listing.code} (${crop.commodityId.nameEn}) from ${buyerName(buyer)}`,
    meta: { listingId: listing._id, bidId: bid._id },
  })
  return bid
}

// All or nothing: order created, lot SOLD, this bid ACCEPTED, the others REJECTED
export async function acceptBid(farmer, listingRef, bidRef) {
  const listing = await findByRef(Listing, listingRef, 'LST')
  if (!isSame(listing.farmerId, farmer)) throw notYours()
  const chosen = await findByRef(Bid, bidRef, 'BID', { listingId: listing._id })

  let order
  let others = []
  await withCodeRetry(() =>
    mongoose.connection.transaction(async (session) => {
      const sold = await Listing.findOneAndUpdate({ _id: listing._id, status: 'OPEN' }, { status: 'SOLD' }, { session })
      if (!sold) throw notOpen()
      const bid = await Bid.findOneAndUpdate({ _id: chosen._id, status: 'PENDING' }, { status: 'ACCEPTED' }, { session })
      if (!bid || (await User.exists({ _id: bid.buyerId, blocked: true }).session(session))) {
        throw new ApiError(409, 'BID_NOT_PENDING', 'This bid can no longer be accepted')
      }

      const rest = { listingId: listing._id, _id: { $ne: bid._id }, status: 'PENDING' }
      others = await Bid.find(rest).session(session).lean()
      await Bid.updateMany(rest, { status: 'REJECTED' }, { session })
      ;[order] = await Order.create(
        [
          {
            code: await nextCode(Order, 'ORD', session),
            listingId: listing._id,
            bidId: bid._id,
            farmerId: farmer._id,
            buyerId: bid.buyerId,
            commodityId: sold.commodityId,
            quantity: sold.quantity,
            finalPrice: bid.bidPrice,
            totalAmount: Math.round(sold.quantity * bid.bidPrice),
            stageHistory: [{ stage: 0, by: farmer._id }],
          },
        ],
        { session },
      )
    }),
  )

  const buyer = await User.findById(order.buyerId, 'name business')
  const text = `${order.code} confirmed: ${buyerName(buyer)} buys ${listing.code} at ${inr(order.finalPrice)}/qtl`
  const meta = { orderId: order._id }
  await notify(order.farmerId, { kind: 'order', sms: true, text, meta })
  await notify(order.buyerId, { kind: 'order', sms: true, text, meta })
  for (const bid of others) {
    await notify(bid.buyerId, { kind: 'bid', text: `Your bid ${bid.code} on ${listing.code} was not accepted`, meta: { listingId: listing._id } })
  }
  return order
}
