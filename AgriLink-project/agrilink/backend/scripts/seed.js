// Deletes and reloads the 9 AgriLink collections with the demo data. Run: npm run seed
import { env } from '../src/config/env.js'
import { connectDb, disconnectDb, DB_NAME } from '../src/db.js'
import { resetDemo } from './reset.js'
import { DEMO_LOGINS } from './seedData.js'

async function seed() {
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed: NODE_ENV is production')

  await connectDb(env.MONGODB_URI)
  console.log(`MongoDB connected (${DB_NAME})`)

  const counts = await resetDemo()
  console.log('\nSeeded:')
  for (const [name, count] of Object.entries(counts)) console.log(`  ${name.padEnd(16)}${count}`)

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
