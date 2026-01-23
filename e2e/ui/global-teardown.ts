import {
    stopTestServer,
    stopPostgresContainer,
    stopRedisContainer
} from 'e2e-infrastructure'

/**
 * Global teardown that runs once after all Playwright tests.
 *
 * 1. Stops Flowise server
 * 2. Stops Redis container
 * 3. Stops PostgreSQL container
 */
async function globalTeardown() {
    console.log('\n🛑 Stopping E2E test infrastructure...\n')

    try {
        await stopTestServer()
        await stopRedisContainer()
        await stopPostgresContainer()
        console.log('\n✅ E2E infrastructure stopped.\n')
    } catch (error) {
        console.error('\n❌ Error during teardown:', error)
        // Don't throw - we want cleanup to proceed even if there are errors
    }
}

export default globalTeardown
