/**
 * Fixed configuration for E2E tests.
 * Using predetermined ports eliminates the need for cross-process state sharing.
 */

// PostgreSQL Configuration
export const POSTGRES_HOST = 'localhost'
export const POSTGRES_PORT = 5433
export const POSTGRES_DATABASE = 'flowise_test'
export const POSTGRES_USERNAME = 'flowise'
export const POSTGRES_PASSWORD = 'flowise_test_password'

// Flowise Server Configuration
export const SERVER_PORT = 3000
export const SERVER_HOST = 'localhost'
export const SERVER_BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`

// UI Configuration (for Playwright)
export const UI_PORT = 8080
export const UI_BASE_URL = `http://${SERVER_HOST}:${UI_PORT}`

// Test credentials
export const TEST_ADMIN_NAME = 'Test Admin'
export const TEST_ADMIN_EMAIL = 'admin@test.com'
export const TEST_ADMIN_PASSWORD = 'TestPass123!'
