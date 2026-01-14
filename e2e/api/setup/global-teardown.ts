import {
    stopTestServer,
    stopPostgresContainer
} from 'e2e-infrastructure'

/**
 * Jest global teardown - runs once after all tests.
 *
 * 1. Stops Flowise server
 * 2. Stops PostgreSQL container
 */
export default async function globalTeardown() {
    console.log('\n🛑 Stopping E2E API test infrastructure...\n')

    try {
        await stopTestServer()
        await stopPostgresContainer()
        console.log('\n✅ E2E API infrastructure stopped.\n')
    } catch (error) {
        console.error('\n❌ Error during teardown:', error)
        // Don't throw - we want cleanup to proceed even if there are errors
    }
}
