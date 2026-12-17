import { Router } from 'express'
import { register, login, me, updateMe } from '../controllers/auth.js'
import { requireAuth } from '../middleware/auth.js'
import { loginByIp, loginByIdentifier, registerByIp } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import { registerSchema, loginSchema, profileSchema } from '../validators/auth.js'

const router = Router()

router.post('/register', registerByIp, validate(registerSchema), register)
router.post('/login', loginByIp, validate(loginSchema), loginByIdentifier, login)
router.get('/me', requireAuth, me)
router.patch('/me', requireAuth, validate((req) => profileSchema(req.user.role)), updateMe)

export default router
