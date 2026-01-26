import {
    stopTestServer,
    stopPostgresContainer,
    stopRedisContainer,
    stopQdrantContainer,
    stopAllOllamaContainers,
    stopUnbluMockServer,
    stopHttpBinMockServer,
    USE_OPENAI
} from 'e2e-infrastructure'

/**
 * Jest global teardown - runs once after all tests.
 *
 * Cleanup order (reverse of startup):
 * 1. Stops Flowise server
 * 2. Stops Unblu Mock Server
 * 3. Stops Ollama containers (if they were started)
 * 4. Stops Qdrant container
 * 5. Stops Redis container
 * 6. Stops PostgreSQL container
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
        // 1. Stop Flowise server first
        await stopTestServer()

        // 2. Stop Mock Servers
        await stopUnbluMockServer()
        await stopHttpBinMockServer()

        // 3. Stop Ollama containers (only if they were started)
        if (!USE_OPENAI) {
            await stopAllOllamaContainers()
        }

        // 4. Stop Qdrant container
        await stopQdrantContainer()

        // 5. Stop Redis container
        await stopRedisContainer()

        // 6. Stop PostgreSQL container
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
