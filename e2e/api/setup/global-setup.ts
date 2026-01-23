import {
    startPostgresContainer,
    startRedisContainer,
    startQdrantContainer,
    startFakeEmbeddingsServer,
    startTestServer,
    setupTestData,
    getDataSource,
    enableRedis,
    enableQdrant,
    SERVER_BASE_URL,
    FAKE_EMBEDDINGS_URL,
    QDRANT_URL
} from 'e2e-infrastructure'

/**
 * Jest global setup - runs once before all tests (WITH Redis + Qdrant + Fake Embeddings).
 *
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Redis container via Testcontainers (for BullMQ)
 * 3. Starts Qdrant container via Testcontainers (for vector store)
 * 4. Starts Fake Embeddings server (OpenAI-compatible, no API key needed)
 * 5. Starts Flowise server with PostgreSQL + Redis + Qdrant connection
 * 6. Creates test data (organization, user, workspace)
 *
 * Note: E2E_TEST_SUITE=api is set in package.json test script
 * to ensure API-specific ports (Server 3001, PostgreSQL 5434, Redis 6380, Qdrant 6334).
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure (with Redis + Qdrant + Fake Embeddings)...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Redis container (for BullMQ scheduled jobs)
        await startRedisContainer()

        // 3. Start Qdrant container (for vector store)
        await startQdrantContainer()

        // 4. Start Fake Embeddings server (OpenAI-compatible)
        await startFakeEmbeddingsServer()

        // 5. Enable Redis + Qdrant and start Flowise server
        enableRedis()
        enableQdrant()
        await startTestServer()

        // 6. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready:`)
        console.log(`   - Flowise: ${SERVER_BASE_URL}`)
        console.log(`   - Qdrant: ${QDRANT_URL}`)
        console.log(`   - Fake Embeddings: ${FAKE_EMBEDDINGS_URL}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
