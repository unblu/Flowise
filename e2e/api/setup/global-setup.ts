import {
    startPostgresContainer,
    startTestServer,
    setupTestData,
    getDataSource,
    SERVER_BASE_URL
} from 'e2e-infrastructure'

/**
 * Jest global setup - runs once before all tests.
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Flowise server with PostgreSQL connection
 * 3. Creates test data (organization, user, workspace)
 *
 * Note: E2E_TEST_SUITE=api is set in package.json test script
 * to ensure API-specific ports (Server 3001, PostgreSQL 5434).
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Flowise server (connects to PostgreSQL)
        await startTestServer()

        // 3. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready at ${SERVER_BASE_URL}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
