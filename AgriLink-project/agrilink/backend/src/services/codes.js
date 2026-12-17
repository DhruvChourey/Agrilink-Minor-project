// Readable codes without a counter collection: highest + 1, retried if two requests collide
const START = { LST: 1000, BID: 3000, ORD: 500 }

export async function nextCode(Model, prefix, session = null) {
  const [top] = await Model.aggregate([
    { $group: { _id: null, max: { $max: { $toInt: { $arrayElemAt: [{ $split: ['$code', '-'] }, 1] } } } } },
  ]).session(session)
  return `${prefix}-${(top?.max ?? START[prefix]) + 1}`
}

// A transaction is aborted by a duplicate key, so the whole operation is run again
export async function withCodeRetry(operation, attempts = 10) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation()
    } catch (err) {
      if (attempt >= attempts || !(err.code === 11000 && err.keyPattern?.code)) throw err
    }
  }
}
