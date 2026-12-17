import { env } from '../config/env.js'

const TIMEOUT_MS = 3000
const ROAD_FACTOR = 1.28
const cache = new Map()

// Points are [lng, lat]
export function haversineKm([lng1, lat1], [lng2, lat2]) {
  const rad = (deg) => (deg * Math.PI) / 180
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export const estimateRoadKm = (from, to) => Math.round(haversineKm(from, to) * ROAD_FACTOR * 10) / 10

// Road distance from OSRM; if it fails or takes over 3 s, straight line × 1.28
export async function roadKm(from, to) {
  const key = `${from};${to}`
  if (cache.has(key)) return { km: cache.get(key), source: 'osrm' }
  try {
    const res = await fetch(`${env.OSRM_BASE_URL}/route/v1/driving/${key}?overview=false`, { signal: AbortSignal.timeout(TIMEOUT_MS) })
    if (!res.ok) throw new Error(`status ${res.status}`)
    const metres = (await res.json()).routes?.[0]?.distance
    if (!Number.isFinite(metres)) throw new Error('no route')
    const km = Math.round(metres / 100) / 10
    if (cache.size >= 500) cache.clear()
    cache.set(key, km)
    return { km, source: 'osrm' }
  } catch {
    return { km: estimateRoadKm(from, to), source: 'estimate' }
  }
}
