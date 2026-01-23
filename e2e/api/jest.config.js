/**
 * Jest configuration WITH Redis (default).
 * Runs all tests including scheduler tests.
 *
 * Usage: pnpm test (or e2e:api:redis from root)
 */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/tests/**/*.spec.ts'],
    globalSetup: '<rootDir>/setup/global-setup.ts',
    globalTeardown: '<rootDir>/setup/global-teardown.ts',
    // Increased timeout for LLM tests with larger models (qwen2:1.5b)
    testTimeout: 300000,
    // Run tests sequentially to avoid race conditions with shared Ollama container
    maxWorkers: 1,
    // Ensure proper cleanup
    forceExit: true,
    detectOpenHandles: false
}
