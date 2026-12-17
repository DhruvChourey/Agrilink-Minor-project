import { Notification, User } from '../models/index.js'
import { sendSms } from './sms.js'

// Runs after the real work has been saved, so a failure here is logged and not thrown
export async function notify(userId, { kind, text, sms = false, meta }) {
  try {
    await Notification.create({ userId, kind, text, meta, channel: sms ? 'SMS' : 'App' })
    if (!sms) return
    const user = await User.findById(userId, 'phone')
    if (user?.phone) await sendSms(user.phone, text)
  } catch (err) {
    console.error(`Notification failed: ${err.message}`)
  }
}

export const listNotifications = (userId, { channel }) =>
  // Nothing in the app creates "forecast" notes; the only ones are sample advice from the seed data
  Notification.find({ userId, kind: { $ne: 'forecast' }, ...(channel && { channel }) })
    .sort({ sentAt: -1 })
    .limit(100)
    .select('-__v')
    .lean()

export const markRead = (userId, id) => Notification.findOneAndUpdate({ _id: id, userId }, { read: true }, { returnDocument: 'after' }).select('-__v')
