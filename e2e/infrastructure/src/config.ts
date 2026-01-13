/**
 * Configuration for E2E tests.
 * Each test suite uses fixed ports to avoid conflicts when running in parallel.
 *
 * Set E2E_TEST_SUITE environment variable:
 * - 'ui' (default): Server 3000, PostgreSQL 5433
 * - 'api': Server 3001, PostgreSQL 5434
 */

// Determine which test suite is running
const testSuite = process.env.E2E_TEST_SUITE || 'ui'

// Fixed ports per test suite (avoiding 3000 which is used by other integration tests)
const PORTS = {
    ui: { server: 3002, postgres: 5435 },
    api: { server: 3001, postgres: 5434 }
} as const

const suiteConfig = PORTS[testSuite as keyof typeof PORTS] || PORTS.ui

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

// Test credentials
export const TEST_ADMIN_NAME = 'Test Admin'
export const TEST_ADMIN_EMAIL = 'admin@test.com'
export const TEST_ADMIN_PASSWORD = 'TestPass123!'
