import { Schema, model, pointSchema } from './common.js'

const mandiSchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  nameEn: { type: String, required: true },
  nameHi: { type: String, required: true },
  district: { type: String, required: true },
  state: { type: String, default: 'MP' },
  location: { type: pointSchema, required: true },
  feePct: { type: Number, default: 0.01, min: 0, max: 1 },
  active: { type: Boolean, default: true },
})

mandiSchema.index({ location: '2dsphere' })

export const Mandi = model('Mandi', mandiSchema)
