import { ApiError } from '../utils/ApiError.js'

export function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', `No route for ${req.method} ${req.path}`))
}

// Every error leaves the API as { error: { code, message } }
function describe(err) {
  if (err instanceof ApiError) return [err.status, err.code, err.message]
  if (err.type === 'entity.parse.failed') return [400, 'INVALID_JSON', 'Request body is not valid JSON']
  if (err.type === 'entity.too.large') return [413, 'BODY_TOO_LARGE', 'Request body is too large']
  if (err.name === 'ValidationError') return [400, 'VALIDATION_ERROR', err.message]
  if (err.name === 'CastError') return [400, 'VALIDATION_ERROR', `Invalid value for ${err.path}`]
  if (err.code === 11000) return [409, 'DUPLICATE', 'That record already exists']
  return [500, 'INTERNAL', 'Something went wrong']
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  const [status, code, message] = describe(err)
  if (status >= 500) console.error(err)
  res.status(status).json({ error: { code, message } })
}
