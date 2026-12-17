// Price alerts live inside users.alerts
import { User, Commodity, Mandi } from '../models/index.js'
import { ApiError } from '../utils/ApiError.js'
import { istDay } from '../utils/dates.js'
import { inr } from '../utils/format.js'
import { getCommodity, getMandi, latestPrice } from './prices.js'
import { notify } from './notify.js'

const MAX_ALERTS = 20

async function lookups() {
  const [commodities, mandis] = await Promise.all([Commodity.find().lean(), Mandi.find().lean()])
  const byId = (list) => new Map(list.map((d) => [String(d._id), d]))
  return { commodities: byId(commodities), mandis: byId(mandis) }
}

const view = (alert, { commodities, mandis }) => ({
  id: alert._id,
  commodity: commodities.get(String(alert.commodityId))?.slug,
  mandi: mandis.get(String(alert.mandiId))?.slug,
  op: alert.op,
  price: alert.price,
  on: alert.on,
  lastSentAt: alert.lastSentAt,
})

export async function listAlerts(user) {
  const names = await lookups()
  return user.alerts.map((a) => view(a, names))
}

async function idsFor({ commodity, mandi }) {
  return {
    ...(commodity && { commodityId: (await getCommodity(commodity))._id }),
    ...(mandi && { mandiId: (await getMandi(mandi))._id }),
  }
}

export async function createAlert(user, { commodity, mandi, op, price }) {
  if (user.alerts.length >= MAX_ALERTS) throw new ApiError(409, 'TOO_MANY_ALERTS', `You can keep up to ${MAX_ALERTS} alerts`)
  user.alerts.push({ ...(await idsFor({ commodity, mandi })), op, price })
  await user.save()
  return view(user.alerts.at(-1), await lookups())
}

function ownAlert(user, id) {
  const alert = /^[a-f\d]{24}$/i.test(id) && user.alerts.id(id)
  if (!alert) throw new ApiError(404, 'NOT_FOUND', 'Alert not found')
  return alert
}

export async function updateAlert(user, id, { commodity, mandi, ...changes }) {
  const alert = ownAlert(user, id)
  const next = { ...changes, ...(await idsFor({ commodity, mandi })) }
  alert.set(next)
  // A changed rule may notify again today
  if (Object.keys(next).some((k) => k !== 'on')) alert.lastSentAt = undefined
  await user.save()
  return view(alert, await lookups())
}

export async function deleteAlert(user, id) {
  ownAlert(user, id).deleteOne()
  await user.save()
}

// One SMS per alert per IST day while the latest price is past the threshold
export async function checkAlerts(now = new Date()) {
  const dayStart = new Date(istDay(now).getTime() - 5.5 * 60 * 60 * 1000)
  const names = await lookups()
  const prices = new Map()
  let sent = 0

  for (const user of await User.find({ 'alerts.on': true }).lean()) {
    for (const alert of user.alerts.filter((a) => a.on)) {
      const key = `${alert.commodityId}|${alert.mandiId}`
      if (!prices.has(key)) prices.set(key, await latestPrice(alert.commodityId, alert.mandiId))
      const modal = prices.get(key)?.modalPrice
      if (!modal || !(alert.op === '>' ? modal > alert.price : modal < alert.price)) continue

      // Claim today's send first, so two checks cannot both send it
      const claim = await User.updateOne(
        { _id: user._id, alerts: { $elemMatch: { _id: alert._id, $or: [{ lastSentAt: null }, { lastSentAt: { $lt: dayStart } }] } } },
        { $set: { 'alerts.$.lastSentAt': now } },
      )
      if (!claim.modifiedCount) continue

      const crop = names.commodities.get(String(alert.commodityId))?.nameEn
      const place = names.mandis.get(String(alert.mandiId))?.nameEn
      await notify(user._id, {
        kind: 'price',
        sms: true,
        text: `${crop} at ${place} is ${inr(modal)}/qtl, ${alert.op === '>' ? 'above' : 'below'} your alert of ${inr(alert.price)}`,
        meta: { alertId: alert._id },
      })
      sent++
    }
  }
  return sent
}
