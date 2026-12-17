// Daily mandi prices from data.gov.in (Agmarknet)
const RESOURCE = 'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070'

// A second data.gov.in resource that holds past days. The one above only has the current day
const HISTORY = 'https://api.data.gov.in/resource/35985678-0d79-46b4-9ed6-6f13308a1d24'
const PAGE = 10000 // Madhya Pradesh has about 2,000 rows a day

// Agmarknet's spelling of our crops (checked against the live feed, 17 Dec 2026)
export const AGMARKNET_NAMES = { onion: 'Onion', tomato: 'Tomato', potato: 'Potato', wheat: 'Wheat', soybean: 'Soyabean' }

export async function fetchRecords(apiKey, commodityName) {
  const params = new URLSearchParams({
    'api-key': apiKey,
    format: 'json',
    limit: '1000',
    'filters[state.keyword]': 'Madhya Pradesh',
    'filters[commodity]': commodityName,
  })
  const res = await fetch(`${RESOURCE}?${params}`, { signal: AbortSignal.timeout(20000) })
  // The URL holds the key, so it must not appear in the message
  if (!res.ok) throw new Error(`data.gov.in answered ${res.status}`)
  const records = (await res.json()).records ?? []
  // The API's commodity filter is a text match: "Potato" also returns "Sweet Potato"
  return records.filter((r) => tidy(r).commodity?.toLowerCase() === commodityName.toLowerCase())
}

// Every Madhya Pradesh row for one day (date: midnight UTC). Empty when the day isn't published
export async function fetchDay(apiKey, date) {
  const [y, m, d] = date.toISOString().slice(0, 10).split('-')
  const records = []
  for (let offset = 0; ; offset += PAGE) {
    const params = new URLSearchParams({
      'api-key': apiKey,
      format: 'json',
      limit: String(PAGE),
      offset: String(offset),
      'filters[State]': 'Madhya Pradesh',
      'filters[Arrival_Date]': `${d}/${m}/${y}`,
    })
    const res = await fetch(`${HISTORY}?${params}`, { signal: AbortSignal.timeout(90000) })
    if (!res.ok) throw new Error(`data.gov.in answered ${res.status}`)
    const body = await res.json()
    if (!Array.isArray(body.records)) throw new Error('data.gov.in sent no records list')
    records.push(...body.records.map(tidy))
    if (!body.records.length || records.length >= Number(body.total)) break
  }
  // The filters are text matches, so check them again
  return records.filter((r) => r.state === 'Madhya Pradesh' && r.arrival_date === `${d}/${m}/${y}`)
}

// "Indore(F&V) APMC" -> "indore"
const marketSlug = (name = '') => name.replace(/\(.*?\)/g, '').replace(/apmc/i, '').trim().toLowerCase().replace(/\s+/g, '-')

// The feed sends lower case names (modal_price); older exports used Modal_x0020_Price
const tidy = (record) => Object.fromEntries(Object.entries(record).map(([k, v]) => [k.toLowerCase().replaceAll('_x0020_', '_'), v]))

function parseDate(text = '') {
  const [d, m, y] = text.split('/').map(Number)
  return d && m && y ? new Date(Date.UTC(y, m - 1, d)) : null
}

// One row per mandi and day; several varieties are merged. Oldest first.
export function normalise(records, mandiSlugs) {
  const groups = new Map()
  for (const record of records.map(tidy)) {
    const mandi = marketSlug(record.market)
    const date = parseDate(record.arrival_date)
    const [min, max, modal] = [record.min_price, record.max_price, record.modal_price].map((v) => Math.round(Number(v)))
    if (!mandiSlugs.includes(mandi) || !date || !(min > 0 && max > 0 && modal > 0)) continue

    const key = `${mandi}|${date.toISOString()}`
    const group = groups.get(key) ?? { mandi, date, mins: [], maxes: [], modals: [] }
    group.mins.push(min)
    group.maxes.push(max)
    group.modals.push(modal)
    groups.set(key, group)
  }
  return [...groups.values()]
    .map((g) => ({
      mandi: g.mandi,
      date: g.date,
      minPrice: Math.min(...g.mins),
      maxPrice: Math.max(...g.maxes),
      modalPrice: Math.round(g.modals.reduce((a, b) => a + b, 0) / g.modals.length),
    }))
    .sort((a, b) => a.date - b.date)
}
