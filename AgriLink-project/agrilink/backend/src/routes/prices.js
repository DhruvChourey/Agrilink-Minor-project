import { Router } from 'express'
import * as c from '../controllers/prices.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { latestQuery, historyQuery, seriesQuery, snapshotQuery, bestMandiBody } from '../validators/prices.js'

const router = Router()

router.get('/commodities', c.commodities)
router.get('/mandis', c.mandis)
// Public: the website shows the forecast model and its measured error before anyone signs in
router.get('/model', c.model)
router.get('/prices/snapshot', requireAuth, validate(snapshotQuery, 'query'), c.snapshot)
router.get('/prices/latest', requireAuth, validate(latestQuery, 'query'), c.latest)
router.get('/prices/history', requireAuth, validate(historyQuery, 'query'), c.history)
router.get('/prices/forecast', requireAuth, validate(seriesQuery, 'query'), c.forecast)
router.post('/prices/best-mandi', requireAuth, requireRole('farmer', 'fpo', 'buyer'), validate(bestMandiBody), c.bestMandi)

export default router
