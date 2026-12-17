import { Router } from 'express'
import * as c from '../controllers/admin.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import * as v from '../validators/admin.js'

const router = Router()
router.use(requireAuth, requireRole('admin'))

router.get('/metrics', c.metrics)
router.get('/model', c.model)
router.post('/sync', c.sync)

router.get('/users', validate(v.usersQuery, 'query'), c.users)
router.patch('/users/:id', validate(v.userPatch), c.userUpdate)

router.get('/listings', validate(v.listingsQuery, 'query'), c.listings)
router.get('/orders', validate(v.ordersQuery, 'query'), c.orders)
router.get('/notifications', validate(v.logQuery, 'query'), c.notifications)

router.get('/mandis', c.mandis)
router.post('/mandis', validate(v.mandiBody), c.mandiCreate)
router.patch('/mandis/:slug', validate(v.mandiPatch), c.mandiUpdate)

router.get('/commodities', c.commodities)
router.post('/commodities', validate(v.commodityBody), c.commodityCreate)
router.patch('/commodities/:slug', validate(v.commodityPatch), c.commodityUpdate)

router.post('/reset-demo', validate(v.resetBody), c.resetDemoData)

export default router
