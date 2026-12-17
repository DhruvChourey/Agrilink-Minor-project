import { Schema, model, pointSchema, ref, rupees, createdAtOnly } from './common.js'

export const GRADES = ['A', 'B', 'C']
export const LISTING_STATUS = ['OPEN', 'SOLD', 'CANCELLED']

const listingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, match: /^LST-\d+$/ },
    farmerId: ref('User'),
    commodityId: ref('Commodity'),
    quantity: { type: Number, required: true, validate: { validator: (v) => v > 0, message: 'quantity must be greater than 0' } },
    grade: { type: String, enum: GRADES, required: true },
    floorPrice: { ...rupees, required: true },
    note: { type: String, trim: true, maxlength: 500 },
    photos: [String],
    readyFrom: Date,
    pickup: {
      village: String,
      district: String,
      location: { type: pointSchema },
    },
    status: { type: String, enum: LISTING_STATUS, default: 'OPEN' },
  },
  createdAtOnly,
)

listingSchema.index({ status: 1, commodityId: 1, createdAt: -1 })
listingSchema.index({ farmerId: 1, createdAt: -1 })
listingSchema.index({ 'pickup.location': '2dsphere' })

export const Listing = model('Listing', listingSchema)
