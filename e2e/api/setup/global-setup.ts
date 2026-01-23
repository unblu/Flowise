import {
    startPostgresContainer,
    startRedisContainer,
    startTestServer,
    setupTestData,
    getDataSource,
    enableRedis,
    SERVER_BASE_URL
} from 'e2e-infrastructure'

/**
 * Jest global setup - runs once before all tests (WITH Redis).
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Redis container via Testcontainers (for BullMQ)
 * 3. Starts Flowise server with PostgreSQL + Redis connection
 * 4. Creates test data (organization, user, workspace)
 *
 * Note: E2E_TEST_SUITE=api is set in package.json test script
 * to ensure API-specific ports (Server 3001, PostgreSQL 5434, Redis 6380).
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure (with Redis)...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Redis container (for BullMQ scheduled jobs)
        await startRedisContainer()

        // 3. Enable Redis and start Flowise server
        enableRedis()
        await startTestServer()

        // 4. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready at ${SERVER_BASE_URL} (with Redis)\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
