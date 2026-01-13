/**
 * Test configuration for API E2E tests.
 *
 * Note: We use hardcoded values here instead of importing from e2e-infrastructure
 * because Jest can't parse ESM modules (uuid) that testcontainers depends on.
 * These values must match e2e-infrastructure/src/config.ts
 */
export const config = {
    baseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
    testUser: {
        email: 'admin@test.com',
        password: 'TestPass123!'
    }
}
