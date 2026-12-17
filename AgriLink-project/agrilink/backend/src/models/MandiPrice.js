import { Schema, model, ref, rupees } from './common.js'

const mandiPriceSchema = new Schema({
  mandiId: ref('Mandi'),
  commodityId: ref('Commodity'),
  date: { type: Date, required: true },
  minPrice: { ...rupees, required: true },
  maxPrice: { ...rupees, required: true },
  modalPrice: { ...rupees, required: true },
  arrivals: { type: Number, min: 0 },
  filled: { type: Boolean, default: false }, // true when interpolated
  source: { type: String, required: true },
})

mandiPriceSchema.index({ mandiId: 1, commodityId: 1, date: 1 }, { unique: true })

export const MandiPrice = model('MandiPrice', mandiPriceSchema)
