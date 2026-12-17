import { Schema, model } from './common.js'

const commoditySchema = new Schema({
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  nameEn: { type: String, required: true },
  nameHi: { type: String, required: true },
  category: { type: String, required: true },
  unit: { type: String, enum: ['quintal'], default: 'quintal' },
  color: String,
})

export const Commodity = model('Commodity', commoditySchema)
