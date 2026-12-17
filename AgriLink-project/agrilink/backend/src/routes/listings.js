import { Router } from 'express'
import * as c from '../controllers/listings.js'
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { listingBody, listingPatch, listingQuery, advisoryQuery, bidBody } from '../validators/market.js'

const router = Router()
const farmer = [requireAuth, requireRole('farmer', 'fpo')]
const buyer = [requireAuth, requireRole('buyer')]

router.get('/advisory', farmer, validate(advisoryQuery, 'query'), c.advisory)
router.get('/', optionalAuth, validate(listingQuery, 'query'), c.list)
router.post('/', farmer, validate(listingBody), c.create)
router.get('/:id', optionalAuth, c.get)
router.patch('/:id', farmer, validate(listingPatch), c.update)
router.post('/:id/bids', buyer, validate(bidBody), c.bid)
router.post('/:id/bids/:bidId/accept', farmer, c.accept)

export default router
