import { ApiError } from '../utils/ApiError.js'

const missing = (issue) => (issue.code === 'invalid_type' && issue.input === undefined ? 'is required' : undefined)

// Replaces req.body with the parsed value. Pass a function to pick the schema per request.
export const validate = (schema) => (req, res, next) => {
  const chosen = typeof schema === 'function' ? schema(req) : schema
  const result = chosen.safeParse(req.body ?? {}, { error: missing })
  if (!result.success) {
    const message = result.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; ')
    return next(new ApiError(400, 'VALIDATION_ERROR', message))
  }
  req.body = result.data
  next()
}
