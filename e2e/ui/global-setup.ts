import { FullConfig } from '@playwright/test'
import {
    startPostgresContainer,
    startTestServer,
    setupTestData,
    getDataSource
} from 'e2e-infrastructure'

/**
 * Global setup that runs once before all Playwright tests.
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Flowise server with PostgreSQL connection
 * 3. Creates test data (organization, user, workspace)
 */
async function globalSetup(config: FullConfig) {
    console.log('\n🚀 Starting E2E test infrastructure...\n')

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

        console.log('\n✅ E2E infrastructure ready!\n')
    } catch (error) {
        console.error('\n❌ Failed to setup E2E infrastructure:', error)
        throw error
    }
}

export default globalSetup
