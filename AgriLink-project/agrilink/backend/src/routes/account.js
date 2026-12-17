import { Router } from 'express'
import * as c from '../controllers/account.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { alertBody, alertPatch, notificationQuery } from '../validators/market.js'

export const orders = Router()
orders.get('/', requireAuth, c.orderList)
orders.patch('/:id/advance', requireAuth, requireRole('farmer', 'fpo'), c.orderAdvance)

export const notifications = Router()
notifications.get('/', requireAuth, validate(notificationQuery, 'query'), c.notificationList)
notifications.patch('/:id/read', requireAuth, c.notificationRead)

export const alerts = Router()
alerts.use(requireAuth, requireRole('farmer', 'fpo', 'buyer'))
alerts.get('/', c.alertList)
alerts.post('/', validate(alertBody), c.alertCreate)
alerts.patch('/:id', validate(alertPatch), c.alertUpdate)
alerts.delete('/:id', c.alertDelete)

export const admin = Router()
admin.use(requireAuth, requireRole('admin'))
admin.post('/sync', c.sync)
