// Everything the price screens draw, in one request instead of one per crop and mandi
import { MandiPrice } from '../models/index.js'
import { listCommodities, activeMandis, shownRow } from './prices.js'
import { getForecast } from './forecast.js'
import { measureBaseline } from './baseline.js'

export async function snapshot(days) {
  const [commodities, mandis] = await Promise.all([listCommodities(), activeMandis()])
  const pairs = commodities.flatMap((commodity) => mandis.map((mandi) => ({ commodity, mandi })))
  const measured = await measureBaseline()
  const rows = await Promise.all(
    pairs.map(async ({ commodity, mandi }) => {
      const history = await MandiPrice.find({ commodityId: commodity._id, mandiId: mandi._id })
        .sort({ date: -1 })
        .limit(days)
        .select('-_id date minPrice maxPrice modalPrice arrivals filled source')
        .lean()
      if (history.length < 2) return null
      const { days: forecast, advice } = await getForecast(commodity._id, mandi._id, measured)
      return { commodity: commodity.slug, mandi: mandi.slug, history: history.reverse().map(shownRow), forecast, advice }
    }),
  )
  const series = rows.filter(Boolean)
  // Only crops with prices, and mandis that have all of them, so every screen has a number in every cell
  const crops = commodities.filter((c) => series.some((s) => s.commodity === c.slug))
  const places = mandis.filter((m) => crops.every((c) => series.some((s) => s.commodity === c.slug && s.mandi === m.slug)))
  return { commodities: crops, mandis: places, series: series.filter((s) => places.some((p) => p.slug === s.mandi)) }
}
