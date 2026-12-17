import { Router } from 'express'
import { isDbUp } from '../db.js'

const router = Router()

router.get('/', async (req, res) => {
  const up = await isDbUp()
  res.status(up ? 200 : 503).json({ ok: up, db: up ? 'up' : 'down' })
})

export default router
