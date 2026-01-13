/**
 * Test configuration for API E2E tests.
 *
 * API tests use port 3001 (set via E2E_TEST_SUITE=api in package.json).
 * UI tests use port 3000 (default).
 */
export const config = {
    // API tests run on port 3001 to avoid conflicts with UI tests
    baseUrl: 'http://localhost:3001',
    testUser: {
        email: 'admin@test.com',
        password: 'TestPass123!'
    }
}
