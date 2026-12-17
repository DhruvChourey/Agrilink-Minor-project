import { env } from '../config/env.js'

// Mock provider: it only logs. A real gateway goes behind this same function.
export async function sendSms(phone, text) {
  if (env.NODE_ENV !== 'test') console.log(`[SMS mock] to ${phone}: ${text}`)
}
