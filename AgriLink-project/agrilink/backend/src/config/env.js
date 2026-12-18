import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

const envFile = fileURLToPath(new URL('../../.env', import.meta.url))
// Tests set their own variables, so they never pick up the real Atlas string
if (process.env.NODE_ENV !== 'test' && existsSync(envFile)) process.loadEnvFile(envFile)

const schema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  MONGODB_URI: z
    .string({ error: 'is required' })
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
    .refine((v) => !v.includes('USERNAME:PASSWORD@CLUSTER'), 'is still the placeholder. Paste your Atlas connection string into backend/.env'),
  JWT_SECRET: z.string({ error: 'is required' }).min(32, 'must be at least 32 characters'),
  CORS_ORIGIN: z.string().default('http://localhost:5173').transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  DATA_GOV_API_KEY: z.string().default(''),
  OSRM_BASE_URL: z.url().default('https://router.project-osrm.org'),
  SMS_PROVIDER: z.enum(['mock']).default('mock'),
  SMS_GATEWAY_TOKEN: z.string().default(''),
  ML_ENABLED: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
  ML_SERVICE_URL: z.url().default('http://127.0.0.1:8000'),
  // Sell/hold advice needs the model's error to be this many points below "price stays the same"
  ADVICE_MIN_GAIN: z.coerce.number().default(0),
  TZ: z.string().default('Asia/Kolkata'),
})

export function parseEnv(source) {
  const result = schema.safeParse(source)
  if (!result.success) {
    // Only names and reasons: never echo the values, they are secrets
    const lines = result.error.issues.map((i) => `  - ${i.path.join('.')} ${i.message}`)
    throw new Error(`Invalid environment:\n${lines.join('\n')}`)
  }
  return result.data
}

export const env = parseEnv(process.env)
