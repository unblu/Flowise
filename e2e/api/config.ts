/**
 * Test configuration for API E2E tests.
 *
 * API tests use port 3001 (set via E2E_TEST_SUITE=api in package.json).
 * UI tests use port 3000 (default).
 *
 * Port assignments for E2E_TEST_SUITE=api:
 * - Server: 3001
 * - PostgreSQL: 5434
 * - Redis: 6380
 * - Qdrant: 6334
 * - Fake Embeddings: 8081
 */
export const config = {
    // API tests run on port 3001 to avoid conflicts with UI tests
    baseUrl: 'http://localhost:3001',
    testUser: {
        email: 'admin@test.com',
        password: 'TestPass123!'
    },
    // Infrastructure URLs (matches e2e-infrastructure/src/config.ts for api suite)
    qdrantUrl: 'http://localhost:6334',
    fakeEmbeddingsUrl: 'http://localhost:8081'
}
