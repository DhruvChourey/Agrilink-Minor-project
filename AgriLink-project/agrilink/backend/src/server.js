import { env } from './config/env.js'
import { app } from './app.js'
import { connectDb, disconnectDb, DB_NAME } from './db.js'
import { startPriceSyncJob } from './jobs/priceSync.js'

async function start() {
  await connectDb(env.MONGODB_URI)
  console.log(`MongoDB connected (${DB_NAME})`)

  const server = app.listen(env.PORT, (err) => {
    if (err) {
      console.error(`Could not listen on port ${env.PORT}: ${err.message}`)
      process.exit(1)
    }
    console.log(`AgriLink API on http://localhost:${env.PORT} (${env.NODE_ENV})`)
  })

  const job = startPriceSyncJob()

  const shutdown = () => {
    job.stop()
    server.close(async () => {
      await disconnectDb()
      process.exit(0)
    })
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}

start().catch((err) => {
  console.error(`Startup failed: ${err.message}`)
  process.exit(1)
})
