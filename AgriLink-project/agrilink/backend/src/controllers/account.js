// Orders, notifications, alerts and the admin sync
import * as orders from '../services/orders.js'
import * as alerts from '../services/alerts.js'
import { listNotifications, markRead } from '../services/notify.js'
import { runPriceSync } from '../services/priceSync.js'
import { ApiError } from '../utils/ApiError.js'

export async function orderList(req, res) {
  res.json({ orders: await orders.listOrders(req.user) })
}

export async function orderAdvance(req, res) {
  res.json({ order: await orders.advanceOrder(req.user, req.params.id) })
}

export async function notificationList(req, res) {
  res.json({ notifications: await listNotifications(req.user._id, req.filters) })
}

export async function notificationRead(req, res) {
  const found = /^[a-f\d]{24}$/i.test(req.params.id) && (await markRead(req.user._id, req.params.id))
  if (!found) throw new ApiError(404, 'NOT_FOUND', 'Notification not found')
  res.json({ notification: found })
}

export async function alertList(req, res) {
  res.json({ alerts: await alerts.listAlerts(req.user) })
}

export async function alertCreate(req, res) {
  res.status(201).json({ alert: await alerts.createAlert(req.user, req.body) })
}

export async function alertUpdate(req, res) {
  res.json({ alert: await alerts.updateAlert(req.user, req.params.id, req.body) })
}

export async function alertDelete(req, res) {
  await alerts.deleteAlert(req.user, req.params.id)
  res.status(204).end()
}

export async function sync(req, res) {
  res.json(await runPriceSync())
}
