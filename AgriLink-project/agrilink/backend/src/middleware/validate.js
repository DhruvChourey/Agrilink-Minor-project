import { ApiError } from '../utils/ApiError.js'

const missing = (issue) => (issue.code === 'invalid_type' && issue.input === undefined ? 'is required' : undefined)

// Replaces req.body with the parsed value (query strings land in req.filters, because Express 5
// makes req.query read-only). Pass a function to pick the schema per request.
export const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const chosen = typeof schema === 'function' ? schema(req) : schema
    const result = chosen.safeParse(req[source] ?? {}, { error: missing })
    if (!result.success) {
      const message = result.error.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; ')
      return next(new ApiError(400, 'VALIDATION_ERROR', message))
    }
    if (source === 'query') req.filters = result.data
    else req.body = result.data
    next()
  }
