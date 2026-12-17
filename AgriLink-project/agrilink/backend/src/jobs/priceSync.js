import cron from 'node-cron'
import { runPriceSync } from '../services/priceSync.js'

export function startPriceSyncJob() {
  return cron.schedule(
    '0 6 * * *',
    async () => {
      try {
        const r = await runPriceSync()
        const what = r.skipped ? `skipped (${r.reason})` : `saved ${r.saved}, filled ${r.filled}, errors ${r.errors.length}`
        console.log(`Price sync: ${what}; alerts sent ${r.alertsSent ?? 0}`)
      } catch (err) {
        console.error(`Price sync failed: ${err.message}`)
      }
    },
    { timezone: 'Asia/Kolkata' },
  )
}
