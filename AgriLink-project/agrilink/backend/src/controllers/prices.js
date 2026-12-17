import * as prices from '../services/prices.js'
import { getForecast } from '../services/forecast.js'
import { rankMandis, originFor } from '../services/bestMandi.js'
import { modelInfo } from '../services/modelInfo.js'
import { snapshot as buildSnapshot } from '../services/snapshot.js'

export async function commodities(req, res) {
  res.json({ commodities: await prices.listCommodities() })
}

export async function mandis(req, res) {
  res.json({ mandis: await prices.activeMandis() })
}

export async function model(req, res) {
  res.json(await modelInfo())
}

export async function snapshot(req, res) {
  res.json(await buildSnapshot(req.filters.days))
}

export async function latest(req, res) {
  const { commodity } = req.filters
  res.json({ commodity, prices: await prices.latestPrices(commodity) })
}

export async function history(req, res) {
  const { commodity, mandi, days } = req.filters
  res.json({ commodity, mandi, history: await prices.history(commodity, mandi, days) })
}

export async function forecast(req, res) {
  const { commodity, mandi } = req.filters
  const [crop, market] = await Promise.all([prices.getCommodity(commodity), prices.getMandi(mandi)])
  res.json({ commodity, mandi, ...(await getForecast(crop._id, market._id)) })
}

export async function bestMandi(req, res) {
  const { from: sent, ...input } = req.body
  const from = await originFor(req.user, sent)
  const results = await rankMandis({ ...input, from })
  res.json({ ...input, from: { lat: from[1], lng: from[0] }, results })
}
