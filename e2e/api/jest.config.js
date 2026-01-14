module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    testMatch: ['**/tests/**/*.spec.ts'],
    globalSetup: '<rootDir>/setup/global-setup.ts',
    globalTeardown: '<rootDir>/setup/global-teardown.ts',
    testTimeout: 30000
}
