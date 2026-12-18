// Sample data for the AgriLink prototype, replaced by server data after sign-in (see hydrate below). Shapes follow the 9 MongoDB collections in the report
// (users, commodities, mandis, mandiprices, priceforecasts, listings, bids, orders, notifications).

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const COMMODITIES = [
  { id: 'onion', en: 'Onion', hi: 'प्याज़', base: 1850, vol: 0.028, drift: 0.006, color: '#B5532F', category: 'Vegetable' },
  { id: 'tomato', en: 'Tomato', hi: 'टमाटर', base: 1450, vol: 0.045, drift: -0.004, color: '#C2412D', category: 'Vegetable' },
  { id: 'potato', en: 'Potato', hi: 'आलू', base: 1250, vol: 0.018, drift: 0.002, color: '#A7843B', category: 'Vegetable' },
  { id: 'wheat', en: 'Wheat', hi: 'गेहूँ', base: 2425, vol: 0.008, drift: 0.0015, color: '#C79A2B', category: 'Cereal' },
  { id: 'soybean', en: 'Soybean', hi: 'सोयाबीन', base: 4650, vol: 0.012, drift: 0.003, color: '#5E7F3A', category: 'Oilseed' },
]

// Distances are road km from the sample farmer's village near Dewas.
export const MANDIS = [
  { id: 'indore', en: 'Indore', hi: 'इंदौर', district: 'Indore', km: 38, lat: 22.7196, lng: 75.8577, offset: 0.0, fee: 0.01 },
  { id: 'dewas', en: 'Dewas', hi: 'देवास', district: 'Dewas', km: 9, lat: 22.9676, lng: 76.0534, offset: -0.045, fee: 0.01 },
  { id: 'ujjain', en: 'Ujjain', hi: 'उज्जैन', district: 'Ujjain', km: 46, lat: 23.1765, lng: 75.7885, offset: -0.012, fee: 0.01 },
  { id: 'shajapur', en: 'Shajapur', hi: 'शाजापुर', district: 'Shajapur', km: 74, lat: 23.4273, lng: 76.273, offset: -0.03, fee: 0.01 },
  { id: 'sehore', en: 'Sehore', hi: 'सीहोर', district: 'Sehore', km: 112, lat: 23.2032, lng: 77.0844, offset: 0.016, fee: 0.01 },
  { id: 'bhopal', en: 'Bhopal', hi: 'भोपाल', district: 'Bhopal', km: 151, lat: 23.2599, lng: 77.4126, offset: 0.028, fee: 0.01 },
  { id: 'ratlam', en: 'Ratlam', hi: 'रतलाम', district: 'Ratlam', km: 143, lat: 23.3315, lng: 75.0367, offset: 0.006, fee: 0.01 },
  { id: 'mandsaur', en: 'Mandsaur', hi: 'मंदसौर', district: 'Mandsaur', km: 214, lat: 24.0734, lng: 75.0679, offset: 0.034, fee: 0.01 },
]

export const DAYS = 60
const today = new Date()
today.setHours(0, 0, 0, 0)

export function dayLabel(offset) {
  const d = new Date(today)
  d.setDate(d.getDate() + offset)
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

// mandiprices: history[commodity][mandi] = [{ min, max, modal }...] oldest → today
export const HISTORY = {}
// priceforecasts: next 7 days of modal price
export const FORECAST = {}
// Set by the server: may this forecast be used for sell/hold advice and ranking? Never for sample data
const ADVICE = {}

COMMODITIES.forEach((c, ci) => {
  const r = rng(91 + ci * 17)
  const series = []
  let p = c.base * (1 - c.drift * DAYS * 0.55)
  for (let i = 0; i < DAYS; i++) {
    const season = Math.sin(i / 9 + ci) * c.vol * 0.6
    p = p * (1 + c.drift * 0.6 + (r() - 0.5) * c.vol + season * 0.15)
    series.push(p)
  }
  // anchor the last point to the base price so headline numbers stay clean
  const k = c.base / series[series.length - 1]
  HISTORY[c.id] = {}
  FORECAST[c.id] = {}
  MANDIS.forEach((m, mi) => {
    const rm = rng(300 + ci * 31 + mi * 7)
    HISTORY[c.id][m.id] = series.map((v) => {
      const modal = Math.round((v * k * (1 + m.offset + (rm() - 0.5) * 0.012)) / 5) * 5
      const spread = modal * (0.05 + rm() * 0.04)
      return { modal, min: Math.round((modal - spread) / 5) * 5, max: Math.round((modal + spread * 0.8) / 5) * 5, arrivals: Math.round(120 + rm() * 900) }
    })
    const last = HISTORY[c.id][m.id][DAYS - 1].modal
    const trend = c.id === 'onion' ? 0.0086 : c.drift * 1.4
    const rf = rng(700 + ci * 13 + mi)
    FORECAST[c.id][m.id] = Array.from({ length: 7 }, (_, i) => {
      const v = last * (1 + trend * (i + 1) + (rf() - 0.5) * c.vol * 0.25)
      const band = last * c.vol * (0.6 + i * 0.22)
      return { modal: Math.round(v / 5) * 5, lo: Math.round((v - band) / 5) * 5, hi: Math.round((v + band) / 5) * 5 }
    })
  })
})

// Price dates from the server are midnight UTC of the mandi's day
export const shortDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })

const CROP_ORDER = COMMODITIES.map((c) => c.id)
const MANDI_ORDER = MANDIS.map((m) => m.id)
const SAMPLE_KM = Object.fromEntries(MANDIS.map((m) => [m.id, m.km]))
const place = (order, id) => (order.includes(id) ? order.indexOf(id) : order.length)

// Swaps the sample market data for the server's, in the same shapes, so no screen has to change
export function hydrate({ commodities, mandis, series }, km = {}) {
  if (!commodities.length || !mandis.length) return
  for (const table of [HISTORY, FORECAST, ADVICE]) for (const key of Object.keys(table)) delete table[key]
  for (const c of commodities) {
    HISTORY[c.slug] = {}
    FORECAST[c.slug] = {}
    ADVICE[c.slug] = {}
  }
  for (const s of series) {
    HISTORY[s.commodity][s.mandi] = s.history.map((d) => ({ date: d.date, min: d.minPrice, max: d.maxPrice, modal: d.modalPrice, arrivals: d.arrivals ?? 0, source: d.source }))
    ADVICE[s.commodity][s.mandi] = s.advice === true
    FORECAST[s.commodity][s.mandi] = s.forecast.map((d) => ({ date: d.date, modal: d.modal, lo: d.lo, hi: d.hi }))
  }
  MANDIS.splice(0, MANDIS.length, ...mandis
    .map((m) => {
      const [lng, lat] = m.location.coordinates
      // Distance from the sample farm only if the server gave none
      const straight = Math.round(Math.hypot(lat - 22.98, (lng - 76.12) * 0.92) * 111 * 1.28)
      return { id: m.slug, en: m.nameEn, hi: m.nameHi, district: m.district, lat, lng, fee: m.feePct, offset: 0, km: km[m.slug] ?? SAMPLE_KM[m.slug] ?? straight }
    })
    .sort((a, b) => place(MANDI_ORDER, a.id) - place(MANDI_ORDER, b.id)))
  COMMODITIES.splice(0, COMMODITIES.length, ...commodities
    .map((c) => {
      const series = HISTORY[c.slug].indore ?? Object.values(HISTORY[c.slug])[0]
      return { id: c.slug, en: c.nameEn, hi: c.nameHi, category: c.category, color: c.color ?? '#5E7F3A', base: series.at(-1).modal }
    })
    .sort((a, b) => place(CROP_ORDER, a.id) - place(CROP_ORDER, b.id)))
}

export const commodity = (id) => COMMODITIES.find((c) => c.id === id)
export const mandi = (id) => MANDIS.find((m) => m.id === id)
export const latest = (c, m) => HISTORY[c][m].at(-1)
export const prev = (c, m) => HISTORY[c][m].at(-2)
export const change = (c, m) => {
  const a = latest(c, m).modal, b = prev(c, m).modal
  return ((a - b) / b) * 100
}
// Empty for a series that doesn't have 7 days of live prices yet
export const FORECAST_NOTE = 'Forecast available after 7 days of live data'
export const hasForecast = (c, m) => FORECAST[c]?.[m]?.length > 0
export const ADVICE_NOTE = 'No sell or hold advice yet: the forecast does not beat "price stays the same"'
export const hasAdvice = (c, m) => ADVICE[c]?.[m] === true && hasForecast(c, m)
export const forecastChange = (c, m) => {
  if (!hasForecast(c, m)) return null
  const a = latest(c, m).modal, f = FORECAST[c][m][6].modal
  return ((f - a) / a) * 100
}

// Best-mandi rule from the report:
// net per qtl = expected modal − (road km × transport rate ÷ quantity) − market fees
export function rankMandis(cid, qty = 20, rate = 28, useForecast = false) {
  return MANDIS.map((m) => {
    const gross = useForecast && hasAdvice(cid, m.id) ? FORECAST[cid][m.id][2].modal : latest(cid, m.id).modal
    const transport = (m.km * rate) / Math.max(qty, 1)
    const fees = gross * m.fee
    const net = gross - transport - fees
    return { ...m, gross, transport: Math.round(transport), fees: Math.round(fees), net: Math.round(net) }
  }).sort((a, b) => b.net - a.net)
}

// What forecasts the prices today. Its measured error comes from GET /api/model.
export const MODEL_LABEL = 'baseline-v0'
export const modelLabel = (model) => model?.name ?? MODEL_LABEL

export const SEED = {
  user: { id: 'U-2201', name: 'Ramesh Patel', phone: '98270 41xxx', role: 'farmer', village: 'Bisalkhedi', district: 'Dewas', crops: ['onion', 'wheat', 'soybean'] },
  listings: [
    { id: 'LST-1042', farmer: 'Ramesh Patel', village: 'Bisalkhedi, Dewas', cid: 'onion', qty: 20, grade: 'A', floor: 1820, status: 'OPEN', created: -1, km: 9, note: 'Red onion, 45–55 mm, sorted and bagged' },
    { id: 'LST-1039', farmer: 'Ramesh Patel', village: 'Bisalkhedi, Dewas', cid: 'wheat', qty: 35, grade: 'A', floor: 2400, status: 'OPEN', created: -2, km: 9, note: 'Sharbati, cleaned, 11% moisture' },
    { id: 'LST-1031', farmer: 'Ramesh Patel', village: 'Bisalkhedi, Dewas', cid: 'soybean', qty: 18, grade: 'B', floor: 4520, status: 'SOLD', created: -6, km: 9, note: 'JS-9560, machine threshed' },
    { id: 'LST-1045', farmer: 'Kisan Shakti FPO', village: 'Sonkatch, Dewas', cid: 'potato', qty: 60, grade: 'A', floor: 1210, status: 'OPEN', created: 0, km: 31, note: 'Jyoti variety, cold-store ready' },
    { id: 'LST-1044', farmer: 'Sunita Verma', village: 'Tarana, Ujjain', cid: 'tomato', qty: 12, grade: 'B', floor: 1380, status: 'OPEN', created: 0, km: 58, note: 'Hybrid, half-ripe, crates of 25 kg' },
    { id: 'LST-1043', farmer: 'Malwa Agro FPO', village: 'Ashta, Sehore', cid: 'soybean', qty: 80, grade: 'A', floor: 4600, status: 'OPEN', created: -1, km: 104, note: 'FAQ grade, 10% moisture' },
    { id: 'LST-1040', farmer: 'Govind Singh', village: 'Shujalpur, Shajapur', cid: 'onion', qty: 25, grade: 'B', floor: 1760, status: 'OPEN', created: -2, km: 77, note: 'Mixed size, field dried' },
    { id: 'LST-1038', farmer: 'Rekha Bai', village: 'Mhow, Indore', cid: 'wheat', qty: 15, grade: 'A', floor: 2440, status: 'OPEN', created: -3, km: 52, note: 'Lokwan, bagged 50 kg' },
  ],
  bids: [
    { id: 'BID-3301', lid: 'LST-1042', buyer: 'Shree Ganesh Traders', city: 'Indore', price: 1900, status: 'PENDING', at: '09:42' },
    { id: 'BID-3298', lid: 'LST-1042', buyer: 'FreshKart Retail', city: 'Bhopal', price: 1860, status: 'PENDING', at: '08:15' },
    { id: 'BID-3295', lid: 'LST-1042', buyer: 'Mahakal Sabzi Co.', city: 'Ujjain', price: 1835, status: 'PENDING', at: 'Yesterday' },
    { id: 'BID-3290', lid: 'LST-1039', buyer: 'Annapurna Flour Mills', city: 'Indore', price: 2455, status: 'PENDING', at: 'Yesterday' },
    { id: 'BID-3270', lid: 'LST-1031', buyer: 'Ruchi Oils', city: 'Indore', price: 4610, status: 'ACCEPTED', at: '6 days ago' },
  ],
  orders: [
    { id: 'ORD-509', lid: 'LST-1031', cid: 'soybean', qty: 18, price: 4610, buyer: 'Ruchi Oils', farmer: 'Ramesh Patel', stage: 2, created: -6 },
    { id: 'ORD-504', lid: 'LST-1022', cid: 'wheat', qty: 40, price: 2410, buyer: 'Annapurna Flour Mills', farmer: 'Kisan Shakti FPO', stage: 3, created: -12 },
  ],
  notifications: [
    { id: 'N1', kind: 'bid', text: 'New bid ₹1,900/qtl on LST-1042 (Onion) from Shree Ganesh Traders', at: '09:42', ch: 'SMS' },
    { id: 'N2', kind: 'price', text: 'Onion at Indore crossed your alert of ₹1,840/qtl', at: '06:05', ch: 'SMS' },
    { id: 'N3', kind: 'forecast', text: 'Onion forecast: +6% over 7 days.', at: '06:04', ch: 'App' },
    { id: 'N4', kind: 'order', text: 'ORD-509 dispatched to Ruchi Oils, Indore', at: 'Mon', ch: 'SMS' },
  ],
  alerts: [
    { id: 'A1', cid: 'onion', mid: 'indore', op: '>', price: 1950, on: true },
    { id: 'A2', cid: 'soybean', mid: 'indore', op: '>', price: 4800, on: true },
    { id: 'A3', cid: 'wheat', mid: 'dewas', op: '<', price: 2300, on: false },
  ],
}

export const STAGES = ['Confirmed', 'Dispatched', 'In transit', 'Completed']
