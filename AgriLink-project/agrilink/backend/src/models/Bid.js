import { Schema, model, ref, rupees, createdAtOnly } from './common.js'

export const BID_STATUS = ['PENDING', 'ACCEPTED', 'REJECTED']

const bidSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, match: /^BID-\d+$/ },
    listingId: ref('Listing'),
    buyerId: ref('User'),
    bidPrice: { ...rupees, required: true },
    status: { type: String, enum: BID_STATUS, default: 'PENDING' },
  },
  createdAtOnly,
)

bidSchema.index({ listingId: 1, bidPrice: -1 })
bidSchema.index({ buyerId: 1, createdAt: -1 })

export const Bid = model('Bid', bidSchema)
