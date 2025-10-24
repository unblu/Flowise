import * as Server from '../src'
import { organizationUserRouteTest } from './routes/v1/organization-user.route.test'
import { userRouteTest } from './routes/v1/user.route.test'
import { apiKeyTest } from './utils/api-key.util.test'
import { chatflowsServiceTest } from './services/chatflows.service.test'
import { apiKeyServiceTest } from './services/apikey.service.test'
import { credentialsServiceTest } from './services/credentials.service.test'
import { utilsTest } from './utils/utils.test'
import { setupTestDatabase, teardownTestDatabase } from './setup/testDatabase'
import { createTestFixtures, cleanupTestFixtures } from './fixtures'

// ⏱️ Test timeout is configured in vitest.config.ts (360000ms = 6 minutes)

beforeAll(async () => {
    // 1. Setup in-memory test database
    const dataSource = await setupTestDatabase()

    // 2. Start server (but it will use our test database)
    await Server.start()

    // 3. Override AppDataSource with test database
    const appServer = await import('../src/utils/getRunningExpressApp').then((m) => m.getRunningExpressApp())
    // @ts-ignore - Override for testing
    appServer.AppDataSource = dataSource

    // 4. Create test fixtures (organizations, workspaces, users)
    await createTestFixtures(dataSource)

    // 5. Wait a bit for initialization
    await new Promise((resolve) => setTimeout(resolve, 2000))
})

afterAll(async () => {
    const { getRunningExpressApp } = await import('../src/utils/getRunningExpressApp')
    const { getTestDataSource } = await import('./setup/testDatabase')

    try {
        // 1. Cleanup fixtures
        const dataSource = getTestDataSource()
        await cleanupTestFixtures(dataSource)
    } catch (e) {
        // Ignore if already cleaned
    }

    // 2. Stop server
    try {
        await getRunningExpressApp().stopApp()
    } catch (e) {
        // Ignore if already stopped
    }

    // 3. Teardown database
    await teardownTestDatabase()
})

describe('Routes Test', () => {
    userRouteTest()
    organizationUserRouteTest()
})

describe('Services Test', () => {
    chatflowsServiceTest()
    apiKeyServiceTest()
    credentialsServiceTest()
})

describe('Utils Test', () => {
    apiKeyTest()
    utilsTest()
})
