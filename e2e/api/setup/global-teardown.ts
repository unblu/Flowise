import {
    stopTestServer,
    stopPostgresContainer,
    stopAllOllamaContainers,
    USE_OPENAI
} from 'e2e-infrastructure'

/**
 * Jest global teardown - runs once after all tests.
 *
 * 1. Stops Flowise server
 * 2. Stops PostgreSQL container
 * 3. Stops Ollama containers (LLM + Embedding) - only if they were started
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
        await stopPostgresContainer()
        // Only stop Ollama if it was started (i.e., not using OpenAI)
        if (!USE_OPENAI) {
            await stopAllOllamaContainers()
        }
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
