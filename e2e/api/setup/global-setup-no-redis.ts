import {
    startPostgresContainer,
    startTestServer,
    setupTestData,
    getDataSource,
    startUnbluMockServer,
    startHttpBinMockServer,
    SERVER_BASE_URL,
    UNBLU_MOCK_BASE_URL,
    HTTPBIN_MOCK_BASE_URL
} from 'e2e-infrastructure'

/**
 * Jest global setup for tests WITHOUT Redis.
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Unblu Mock Server (Prism + Proxy) for Unblu API testing
 * 3. Starts HTTPBin Mock Server (local replacement for httpbin.org)
 * 4. Starts Flowise server with PostgreSQL (no Redis)
 * 5. Creates test data (organization, user, workspace)
 *
 * Use this for core API tests that don't require Redis features
 * like scheduled jobs or queue mode.
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure (no Redis)...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Unblu Mock Server (Prism + Proxy)
        await startUnbluMockServer()

        // 3. Start HTTPBin Mock Server (local replacement for httpbin.org)
        await startHttpBinMockServer()

        // 4. Start Flowise server (connects to PostgreSQL only)
        await startTestServer()

        // 5. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready (no Redis):`)
        console.log(`   - Flowise: ${SERVER_BASE_URL}`)
        console.log(`   - Unblu Mock: ${UNBLU_MOCK_BASE_URL}`)
        console.log(`   - HTTPBin Mock: ${HTTPBIN_MOCK_BASE_URL}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
