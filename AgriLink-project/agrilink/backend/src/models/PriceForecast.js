import { Schema, model, ref } from './common.js'

const daySchema = new Schema(
  {
    date: { type: Date, required: true },
    modal: { type: Number, required: true },
    lo: { type: Number, required: true },
    hi: { type: Number, required: true },
  },
  { _id: false },
)

const priceForecastSchema = new Schema({
  mandiId: ref('Mandi'),
  commodityId: ref('Commodity'),
  forecastDate: { type: Date, required: true },
  generatedAt: { type: Date, default: Date.now },
  days: [daySchema],
  modelVersion: { type: String, required: true },
  metrics: { mae: Number, rmse: Number, mape: Number, naiveMape: Number },
})

priceForecastSchema.index({ mandiId: 1, commodityId: 1, forecastDate: -1 })

export const PriceForecast = model('PriceForecast', priceForecastSchema)
