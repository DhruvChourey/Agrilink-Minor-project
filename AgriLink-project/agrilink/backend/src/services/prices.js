import { Commodity, Mandi, MandiPrice } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'

export async function getCommodity(slug) {
  const commodity = await Commodity.findOne({ slug })
  if (!commodity) throw new ApiError(404, 'NOT_FOUND', `Unknown commodity "${slug}"`)
  return commodity
}

export async function getMandi(slug) {
  const mandi = await Mandi.findOne({ slug, active: true })
  if (!mandi) throw new ApiError(404, 'NOT_FOUND', `Unknown mandi "${slug}"`)
  return mandi
}

export const listCommodities = () => Commodity.find().sort({ nameEn: 1 }).select('-__v').lean()
export const activeMandis = () => Mandi.find({ active: true }).sort({ nameEn: 1 }).select('-__v').lean()

// The data.gov.in feed has no arrivals, so a row it updated may still hold the sample figure
export const shownRow = ({ arrivals, ...row }) => (['agmarknet', 'interpolated'].includes(row.source) ? row : { ...row, arrivals })

export const latestPrice = (commodityId, mandiId) => MandiPrice.findOne({ commodityId, mandiId }).sort({ date: -1 }).lean()

// Latest price in every mandi, with the change from the day before
export async function latestPrices(commoditySlug) {
  const commodity = await getCommodity(commoditySlug)
  const mandis = await activeMandis()
  const groups = await MandiPrice.aggregate([
    { $match: { commodityId: commodity._id, mandiId: { $in: mandis.map((m) => m._id) } } },
    { $sort: { mandiId: 1, date: -1 } },
    { $group: { _id: '$mandiId', days: { $firstN: { n: 2, input: '$$ROOT' } } } },
  ])
  const byMandi = new Map(groups.map((g) => [String(g._id), g.days]))

  return mandis
    .filter((m) => byMandi.has(String(m._id)))
    .map((m) => {
      const [today, before] = byMandi.get(String(m._id))
      return {
        mandi: { slug: m.slug, nameEn: m.nameEn, nameHi: m.nameHi, district: m.district },
        date: today.date,
        minPrice: today.minPrice,
        maxPrice: today.maxPrice,
        modalPrice: today.modalPrice,
        changePct: before ? Math.round(((today.modalPrice - before.modalPrice) / before.modalPrice) * 10000) / 100 : null,
        filled: today.filled,
      }
    })
}

export async function history(commoditySlug, mandiSlug, days) {
  const [commodity, mandi] = await Promise.all([getCommodity(commoditySlug), getMandi(mandiSlug)])
  const rows = await MandiPrice.find({ commodityId: commodity._id, mandiId: mandi._id })
    .sort({ date: -1 })
    .limit(days)
    .select('-_id date minPrice maxPrice modalPrice arrivals filled source')
    .lean()
  return rows.reverse().map(shownRow)
}
