import { Schema, model, ref } from './common.js'

export const KINDS = ['bid', 'price', 'forecast', 'order', 'listing', 'system']
export const CHANNELS = ['SMS', 'App']

const notificationSchema = new Schema({
  userId: ref('User'),
  kind: { type: String, enum: KINDS, required: true },
  channel: { type: String, enum: CHANNELS, required: true },
  text: { type: String, required: true },
  meta: Schema.Types.Mixed,
  sentAt: { type: Date, default: Date.now },
  read: { type: Boolean, default: false },
})

notificationSchema.index({ userId: 1, sentAt: -1 })

export const Notification = model('Notification', notificationSchema)
