/**
 * Configuration for E2E tests.
 * Each test suite uses fixed ports to avoid conflicts when running in parallel.
 */

// Fixed ports per test suite
const SUITE_PORTS = {
    ui: { server: 3002, postgres: 5435, redis: 6381 },
    api: { server: 3001, postgres: 5434, redis: 6380 }
} as const

type TestSuite = keyof typeof SUITE_PORTS
const testSuite = (process.env.E2E_TEST_SUITE || 'ui') as TestSuite
const suiteConfig = SUITE_PORTS[testSuite] ?? SUITE_PORTS.ui

// PostgreSQL Configuration
export const POSTGRES_HOST = 'localhost'
export const POSTGRES_PORT = suiteConfig.postgres
export const POSTGRES_DATABASE = 'flowise_test'
export const POSTGRES_USERNAME = 'flowise'
export const POSTGRES_PASSWORD = 'flowise_test_password'

// Server Configuration
export const SERVER_HOST = 'localhost'
export const SERVER_PORT = suiteConfig.server
export const SERVER_BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`

// UI Configuration (for Playwright - Vite dev server)
export const UI_PORT = 8080
export const UI_BASE_URL = `http://${SERVER_HOST}:${UI_PORT}`

// Redis Configuration
export const REDIS_HOST = 'localhost'
export const REDIS_PORT = suiteConfig.redis
export const REDIS_URL = `redis://${REDIS_HOST}:${REDIS_PORT}`

// Test credentials
export const TEST_ADMIN_NAME = 'Test Admin'
export const TEST_ADMIN_EMAIL = 'admin@test.com'
export const TEST_ADMIN_PASSWORD = 'TestPass123!'
