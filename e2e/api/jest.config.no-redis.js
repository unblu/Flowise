/**
 * Jest configuration WITHOUT Redis.
 * Runs all tests EXCEPT scheduler tests (which require Redis).
 *
 * Usage: e2e:api:no-redis from root
 */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/tests/**/*.spec.ts'],
    testPathIgnorePatterns: [
        '/node_modules/',
        // Scheduler tests require Redis
        'documentstore/scheduled-upserts.spec.ts'
    ],
    globalSetup: '<rootDir>/setup/global-setup-no-redis.ts',
    globalTeardown: '<rootDir>/setup/global-teardown-no-redis.ts',
    testTimeout: 30000
}
