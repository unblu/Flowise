import { stopTestServer, stopPostgresContainer, stopUnbluMockServer, stopHttpBinMockServer } from 'e2e-infrastructure'

/**
 * Jest global teardown for tests WITHOUT Redis.
 *
 * Cleanup sequence (reverse of startup):
 * 1. Stop Flowise server (closes DB connections)
 * 2. Stop Unblu Mock Server
 * 3. Stop HTTPBin Mock Server
 * 4. Stop PostgreSQL container
 */
export default async function globalTeardown() {
    console.log('\n🧹 Cleaning up E2E API test infrastructure (no Redis)...\n')

    // Suppress expected PostgreSQL termination errors during container shutdown
    // When the container stops, pg-pool connections receive FATAL 57P01 errors
    const originalListeners = process.listeners('uncaughtException')
    process.removeAllListeners('uncaughtException')
    process.on('uncaughtException', (err: Error & { code?: string }) => {
        if (err.code === '57P01') {
            // Expected: "terminating connection due to administrator command"
            return // Silently ignore
        }
        // Re-throw unexpected errors
        console.error('Unexpected error during teardown:', err)
    })

    try {
        // 1. Stop Flowise server
        await stopTestServer()

        // 2. Stop Unblu Mock Server
        await stopUnbluMockServer()

        // 3. Stop HTTPBin Mock Server
        await stopHttpBinMockServer()

        // 4. Stop PostgreSQL container
        await stopPostgresContainer()

        console.log('\n✅ E2E API cleanup complete (no Redis)\n')
    } catch (error) {
        console.error('\n❌ Error during E2E API cleanup:', error)
        // Don't throw - we want teardown to complete even if there are errors
    } finally {
        // Restore original exception handlers
        process.removeAllListeners('uncaughtException')
        originalListeners.forEach((listener) => process.on('uncaughtException', listener))
    }
}
