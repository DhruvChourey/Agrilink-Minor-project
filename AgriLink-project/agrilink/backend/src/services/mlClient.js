import { env } from '../config/env.js'

export const hasMetrics = (metrics) => Number.isFinite(metrics?.mape) && metrics.mape >= 0 &&
  Number.isFinite(metrics?.naiveMape) && metrics.naiveMape >= 0

export async function mlRequest(route, payload) {
  if (!env.ML_ENABLED) return null
  try {
    const response = await fetch(env.ML_SERVICE_URL.replace(/\/$/, '') + route, {
      ...(payload && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      signal: AbortSignal.timeout(3000),
    })
    return response.ok ? await response.json() : null
  } catch {
    return null
  }
}
