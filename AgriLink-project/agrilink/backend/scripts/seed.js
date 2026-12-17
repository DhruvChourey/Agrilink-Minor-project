// Deletes and reloads the 9 AgriLink collections with the demo data. Run: npm run seed
import { env } from '../src/config/env.js'
import { connectDb, disconnectDb, DB_NAME } from '../src/db.js'
import { MODELS, User, Commodity, Mandi, MandiPrice, Listing, Bid, Order, Notification } from '../src/models/index.js'
import { buildSeedData, DEMO_LOGINS } from './seedData.js'

async function seed() {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV is production')

  // Build first, so a mistake in the data fails before anything is deleted
  const data = await buildSeedData()

  await connectDb(env.MONGODB_URI)
  console.log(`MongoDB connected (${DB_NAME})`)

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

  console.log('\nSeeded:')
  for (const Model of MODELS) console.log(`  ${Model.collection.name.padEnd(16)}${await Model.countDocuments()}`)

  const { farmer, buyer, admin } = DEMO_LOGINS
  console.log('\nDemo logins:')
  console.log(`  farmer  ${farmer.phone} / ${farmer.password}`)
  console.log(`  buyer   ${buyer.phone} / ${buyer.password}`)
  console.log(`  admin   ${admin.email} / ${admin.password}`)
}

seed()
  .catch((err) => {
    console.error(`Seed failed: ${err.message}`)
    process.exitCode = 1
  })
  .finally(disconnectDb)
