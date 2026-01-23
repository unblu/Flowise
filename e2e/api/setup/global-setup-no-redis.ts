import { startPostgresContainer, startTestServer, setupTestData, getDataSource, SERVER_BASE_URL } from 'e2e-infrastructure'

/**
 * Jest global setup for tests WITHOUT Redis.
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Flowise server with PostgreSQL (no Redis)
 * 3. Creates test data (organization, user, workspace)
 *
 * Use this for core API tests that don't require Redis features
 * like scheduled jobs or queue mode.
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure (no Redis)...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Flowise server (connects to PostgreSQL only)
        await startTestServer()

        // 3. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready at ${SERVER_BASE_URL} (no Redis)\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
