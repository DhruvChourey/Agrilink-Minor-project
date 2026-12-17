// Deletes and reloads the 9 collections with the demo data, on the connection that is already open.
// Used by `npm run seed` and by POST /api/admin/reset-demo.
import { MODELS, User, Commodity, Mandi, MandiPrice, Listing, Bid, Order, Notification } from '../src/models/index.js'
import { buildSeedData } from './seedData.js'

export async function resetDemo() {
  // Build first, so a mistake in the data fails before anything is deleted
  const data = await buildSeedData()

  for (const Model of MODELS) {
    await Model.deleteMany({})
    await Model.syncIndexes()
  }

  const plan = [
    [Commodity, data.commodities],
    [Mandi, data.mandis],
    [User, data.users],
    [MandiPrice, data.mandiprices],
    [Listing, data.listings],
    [Bid, data.bids],
    [Order, data.orders],
    [Notification, data.notifications],
  ]
  for (const [Model, docs] of plan) await Model.insertMany(docs)

  const counts = {}
  for (const Model of MODELS) counts[Model.collection.name] = await Model.countDocuments()
  return counts
}
