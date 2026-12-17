import { ApiError } from './ApiError.js'

// Routes accept either the readable code (LST-1042) or the database id
export async function findByRef(Model, ref, prefix, filter = {}) {
  const query = new RegExp(`^${prefix}-\\d+$`, 'i').test(ref)
    ? { code: ref.toUpperCase() }
    : /^[a-f\d]{24}$/i.test(ref)
      ? { _id: ref }
      : null
  const doc = query && (await Model.findOne({ ...filter, ...query }))
  if (!doc) throw new ApiError(404, 'NOT_FOUND', `${Model.modelName} ${ref} not found`)
  return doc
}
