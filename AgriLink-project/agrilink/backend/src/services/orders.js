import { Order, STAGES } from '../models/Order.js'
import { ApiError } from '../utils/ApiError.js'
import { findByRef } from '../utils/findByRef.js'
import { notify } from './notify.js'

const POPULATE = [
  { path: 'commodityId', select: 'slug nameEn nameHi' },
  { path: 'listingId', select: 'code grade' },
  { path: 'farmerId', select: 'name role' },
  { path: 'buyerId', select: 'name business.name business.city' },
]

function view(order) {
  const { commodityId, listingId, farmerId, buyerId, __v, ...rest } = order.toObject()
  return { ...rest, stageName: STAGES[rest.stage], commodity: commodityId, listing: listingId, farmer: farmerId, buyer: buyerId }
}

// Admin sees every order, everyone else their own side
function scope(user) {
  if (user.role === 'admin') return {}
  return user.role === 'buyer' ? { buyerId: user._id } : { farmerId: user._id }
}

export async function listOrders(user) {
  const orders = await Order.find(scope(user)).sort({ createdAt: -1 }).limit(200).populate(POPULATE)
  return orders.map(view)
}

export async function advanceOrder(farmer, ref) {
  const order = await findByRef(Order, ref, 'ORD')
  if (String(order.farmerId) !== String(farmer._id)) throw new ApiError(403, 'FORBIDDEN', 'This order is not yours')
  if (order.stage >= STAGES.length - 1) throw new ApiError(409, 'ORDER_COMPLETED', 'This order is already completed')

  const stage = order.stage + 1
  // Matching the old stage means a double click moves one step, not two
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, stage: order.stage },
    { stage, $push: { stageHistory: { stage, by: farmer._id } } },
    { returnDocument: 'after' },
  )
  if (!updated) throw new ApiError(409, 'ORDER_CHANGED', 'The order just changed, reload and try again')

  const text = `${updated.code} is now ${STAGES[stage]}`
  const meta = { orderId: updated._id }
  await notify(updated.farmerId, { kind: 'order', sms: true, text, meta })
  await notify(updated.buyerId, { kind: 'order', sms: true, text, meta })
  return view(await updated.populate(POPULATE))
}
