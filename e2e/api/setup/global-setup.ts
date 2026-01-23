import {
    startPostgresContainer,
    startRedisContainer,
    startQdrantContainer,
    startAllOllamaContainers,
    startTestServer,
    setupTestData,
    getDataSource,
    enableRedis,
    enableQdrant,
    SERVER_BASE_URL,
    REDIS_URL,
    QDRANT_URL,
    OLLAMA_BASE_URL,
    OLLAMA_MODEL,
    OLLAMA_EMBEDDING_BASE_URL,
    OLLAMA_EMBEDDING_MODEL,
    USE_OPENAI,
    OPENAI_MODEL
} from 'e2e-infrastructure'

/**
 * Jest global setup - runs once before all tests.
 *
 * Infrastructure started:
 * 1. PostgreSQL container via Testcontainers
 * 2. Redis container via Testcontainers (for BullMQ scheduled jobs)
 * 3. Qdrant container via Testcontainers (for vector store)
 * 4. LLM provider: OpenAI (if OPENAI_API_KEY set) or Ollama containers
 * 5. Flowise server with all connections configured
 * 6. Test data (organization, user, workspace)
 *
 * Note: E2E_TEST_SUITE=api is set in package.json test script
 * to ensure API-specific ports (Server 3001, PostgreSQL 5434, Redis 6380, Qdrant 6334, Ollama 11434/11436).
 *
 * LLM Provider: If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 * Otherwise, Ollama containers are started (requires Docker).
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Redis container (for BullMQ scheduled jobs)
        await startRedisContainer()

        // 3. Start Qdrant container (for vector store)
        await startQdrantContainer()

        // 4. Start LLM provider (OpenAI or Ollama)
        if (USE_OPENAI) {
            console.log(`✓ Using OpenAI (model: ${OPENAI_MODEL}) - skipping Ollama containers`)
        } else {
            console.log(`Starting Ollama containers (LLM: ${OLLAMA_MODEL}, Embedding: ${OLLAMA_EMBEDDING_MODEL})`)
            await startAllOllamaContainers()
            console.log(`✓ Ollama ready at ${OLLAMA_BASE_URL} and ${OLLAMA_EMBEDDING_BASE_URL}`)
        }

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

        const llmInfo = USE_OPENAI
            ? `OpenAI (${OPENAI_MODEL})`
            : `Ollama (LLM: ${OLLAMA_MODEL}, Embedding: ${OLLAMA_EMBEDDING_MODEL})`

        console.log(`\n✅ E2E API infrastructure ready:`)
        console.log(`   - Flowise: ${SERVER_BASE_URL}`)
        console.log(`   - Redis: ${REDIS_URL}`)
        console.log(`   - Qdrant: ${QDRANT_URL}`)
        console.log(`   - LLM: ${llmInfo}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
