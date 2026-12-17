import { getCommodity, activeMandis, latestPrice } from './prices.js'
import { getForecast } from './forecast.js'
import { measureBaseline } from './baseline.js'
import { roadKm } from './osrm.js'
import { ApiError } from '../utils/ApiError.js'

// net per qtl = expected modal − (road km × ₹ per km ÷ quantity) − market fee
export function netPerQtl({ price, km, ratePerKm, quantity, feePct }) {
  const transport = (km * ratePerKm) / quantity
  const fees = price * feePct
  return { gross: price, transport: Math.round(transport), fees: Math.round(fees), net: Math.round(price - transport - fees) }
}

// Where the trip starts: the point sent, else the user's village, else the mandi of their district
export async function originFor(user, from) {
  if (from) return [from.lng, from.lat]
  if (user?.location?.coordinates?.length) return [...user.location.coordinates]
  const home = (await activeMandis()).find((m) => m.district === user?.district)
  return home ? home.location.coordinates : null
}

export async function rankMandis({ commodity, quantity, ratePerKm = 28, useForecast = false, from }) {
  if (!from) throw new ApiError(400, 'LOCATION_REQUIRED', 'Send "from": {"lat":..,"lng":..}; your profile has no location')
  const crop = await getCommodity(commodity)

  const measured = useForecast ? await measureBaseline() : undefined
  const rows = await Promise.all(
    (await activeMandis()).map(async (mandi) => {
      const latest = await latestPrice(crop._id, mandi._id)
      if (!latest) return null
      // "Sell later" means the price three days out, as on the screen. A mandi is ranked on today's
      // price when it has no forecast, or the forecast is not accurate enough to rank on
      const forecast = useForecast ? await getForecast(crop._id, mandi._id, measured) : null
      const ahead = forecast?.advice ? forecast.days[2]?.modal : undefined
      const price = ahead ?? latest.modalPrice
      const { km, source } = await roadKm(from, mandi.location.coordinates)
      return {
        mandi: mandi.slug,
        nameEn: mandi.nameEn,
        nameHi: mandi.nameHi,
        district: mandi.district,
        km,
        distanceSource: source,
        priceBasis: ahead === undefined ? 'today' : 'forecast',
        ...netPerQtl({ price, km, ratePerKm, quantity, feePct: mandi.feePct }),
      }
    }),
  )
  return rows.filter(Boolean).sort((a, b) => b.net - a.net)
}
