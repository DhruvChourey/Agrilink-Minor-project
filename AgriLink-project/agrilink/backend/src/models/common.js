import mongoose from 'mongoose'

export const { Schema, model } = mongoose

// GeoJSON Point: coordinates are [longitude, latitude]
export const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point', required: true },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: ([lng, lat, ...rest]) => rest.length === 0 && Math.abs(lng) <= 180 && Math.abs(lat) <= 90,
        message: 'coordinates must be [lng, lat]',
      },
    },
  },
  { _id: false },
)

// Money is whole rupees
export const rupees = {
  type: Number,
  min: [1, '{PATH} must be greater than 0'],
  validate: { validator: Number.isInteger, message: '{PATH} must be a whole number of rupees' },
}

export const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true })

export const createdAtOnly = { timestamps: { createdAt: true, updatedAt: false } }
