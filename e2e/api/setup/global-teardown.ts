import {
    stopTestServer,
    stopPostgresContainer,
    stopRedisContainer,
    stopQdrantContainer,
    stopFakeEmbeddingsServer
} from 'e2e-infrastructure'

/**
 * Jest global teardown - runs once after all tests.
 *
 * 1. Stops Flowise server
 * 2. Stops Fake Embeddings server
 * 3. Stops Qdrant container
 * 4. Stops Redis container
 * 5. Stops PostgreSQL container
 */
export default async function globalTeardown() {
    console.log('\n🛑 Stopping E2E API test infrastructure...\n')

    // Suppress PostgreSQL pool errors during container shutdown
    // Error code 57P01 = "terminating connection due to administrator command"
    // This is expected when the container stops while connections are still idle
    const originalListeners = process.listeners('uncaughtException')
    process.removeAllListeners('uncaughtException')
    process.on('uncaughtException', (err: any) => {
        if (err?.code === '57P01') {
            // Expected error during PostgreSQL container shutdown - ignore
            return
        }
        // Re-throw other errors
        console.error('Uncaught exception during teardown:', err)
        process.exit(1)
    })

    try {
        await stopTestServer()
        await stopFakeEmbeddingsServer()
        await stopQdrantContainer()
        await stopRedisContainer()
        await stopPostgresContainer()
        console.log('\n✅ E2E API infrastructure stopped.\n')
    } catch (error) {
        console.error('\n❌ Error during teardown:', error)
        // Don't throw - we want cleanup to proceed even if there are errors
    } finally {
        // Restore original exception handlers
        process.removeAllListeners('uncaughtException')
        originalListeners.forEach((listener) => process.on('uncaughtException', listener))
    }
}
