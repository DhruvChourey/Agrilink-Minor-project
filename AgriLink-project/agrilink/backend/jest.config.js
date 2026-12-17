export default {
  testEnvironment: 'node',
  // Native ES modules, no Babel
  transform: {},
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
  testTimeout: 30000,
}
