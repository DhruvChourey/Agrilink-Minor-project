import { Schema, model, ref, rupees, createdAtOnly } from './common.js'

export const STAGES = ['Confirmed', 'Dispatched', 'In transit', 'Completed']

const stage = { type: Number, min: 0, max: STAGES.length - 1, validate: Number.isInteger }

const historySchema = new Schema(
  {
    stage: { ...stage, required: true },
    at: { type: Date, default: Date.now },
    by: ref('User'),
  },
  { _id: false },
)

const orderSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, match: /^ORD-\d+$/ },
    // unique: one listing can never produce two orders, even if two accepts race
    listingId: { ...ref('Listing'), unique: true },
    bidId: ref('Bid'),
    farmerId: ref('User'),
    buyerId: ref('User'),
    commodityId: ref('Commodity'),
    quantity: { type: Number, required: true, validate: { validator: (v) => v > 0, message: 'quantity must be greater than 0' } },
    finalPrice: { ...rupees, required: true },
    totalAmount: { type: Number, required: true, min: 1 },
    stage: { ...stage, default: 0 },
    stageHistory: [historySchema],
  },
  createdAtOnly,
)

orderSchema.index({ farmerId: 1, createdAt: -1 })
orderSchema.index({ buyerId: 1, createdAt: -1 })

export const Order = model('Order', orderSchema)
