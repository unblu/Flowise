import { FullConfig } from '@playwright/test'
import {
    startPostgresContainer,
    startRedisContainer,
    startTestServer,
    setupTestData,
    getDataSource,
    SERVER_BASE_URL
} from 'e2e-infrastructure'

/**
 * Global setup that runs once before all Playwright tests.
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Redis container via Testcontainers (for BullMQ)
 * 3. Starts Flowise server with PostgreSQL + Redis connection
 * 4. Creates test data (organization, user, workspace)
 *
 * Note: UI tests use ports (Server 3002, PostgreSQL 5435, Redis 6381).
 */
async function globalSetup(config: FullConfig) {
    console.log('\n🚀 Starting E2E test infrastructure...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Redis container (for BullMQ scheduled jobs)
        await startRedisContainer()

        // 3. Start Flowise server (connects to PostgreSQL + Redis)
        await startTestServer()

        // 4. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E infrastructure ready! Server at ${SERVER_BASE_URL}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E infrastructure:', error)
        throw error
    }
}

export default globalSetup
