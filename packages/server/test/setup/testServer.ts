import { setupTestDatabase, teardownTestDatabase, getTestDataSource } from './testDatabase'
import { createTestFixtures, cleanupTestFixtures, TestFixtures } from '../fixtures'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import logger from '../../src/utils/logger'

let testFixtures: TestFixtures | null = null

export async function setupTestServer() {
    // 1. Setup in-memory database
    const dataSource = await setupTestDatabase()

    // 2. Override the AppDataSource with our test database
    // This is a bit hacky but necessary to inject the test DB
    const appServer = getRunningExpressApp()
    if (appServer) {
        // @ts-ignore - Override AppDataSource for testing
        appServer.AppDataSource = dataSource
    }

    // 3. Create test fixtures
    testFixtures = await createTestFixtures(dataSource)
    logger.debug('✅ Test fixtures created')

    return { dataSource, fixtures: testFixtures }
}

export async function teardownTestServer() {
    const dataSource = getTestDataSource()

    // 1. Cleanup fixtures
    if (testFixtures) {
        await cleanupTestFixtures(dataSource)
        testFixtures = null
        logger.debug('✅ Test fixtures cleaned up')
    }

    // 2. Teardown database
    await teardownTestDatabase()

    // 3. Stop server
    const appServer = getRunningExpressApp()
    if (appServer) {
        await appServer.stopApp()
        logger.debug('✅ Test server stopped')
    }
}

export function getTestFixtures(): TestFixtures {
    if (!testFixtures) {
        throw new Error('Test fixtures not initialized. Call setupTestServer() first.')
    }
    return testFixtures
}
