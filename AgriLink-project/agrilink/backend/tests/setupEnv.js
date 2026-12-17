// Fixed test values. Tests use their own in-memory MongoDB, never the Atlas cluster.
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/unused'
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters'
process.env.CORS_ORIGIN = 'http://localhost:5173'
process.env.DATA_GOV_API_KEY = ''
// Nothing listens here, so tests never call the real routing service
process.env.OSRM_BASE_URL = 'http://127.0.0.1:1'
