import {
    startPostgresContainer,
    startAllOllamaContainers,
    startTestServer,
    setupTestData,
    getDataSource,
    SERVER_BASE_URL,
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
 * 1. Starts PostgreSQL container via Testcontainers
 * 2. Starts Ollama containers (LLM + Embedding) for AI tests (if not using OpenAI)
 * 3. Starts Flowise server with PostgreSQL connection
 * 4. Creates test data (organization, user, workspace)
 *
 * Note: E2E_TEST_SUITE=api is set in package.json test script
 * to ensure API-specific ports (Server 3001, PostgreSQL 5434, Ollama 11434/11436).
 *
 * LLM Provider: If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 * Otherwise, Ollama containers are started.
 */
export default async function globalSetup() {
    console.log('\n🚀 Starting E2E API test infrastructure...\n')

    try {
        // 1. Start PostgreSQL container
        await startPostgresContainer()

        // 2. Start Ollama containers only if not using OpenAI
        if (USE_OPENAI) {
            console.log(`Using OpenAI for LLM tests (model: ${OPENAI_MODEL})`)
            console.log(`  ✓ OPENAI_API_KEY detected - skipping Ollama containers`)
        } else {
            console.log(`Using Ollama for LLM tests (no OPENAI_API_KEY found)`)
            console.log(`Starting Ollama containers...`)
            console.log(`  - LLM model: ${OLLAMA_MODEL}`)
            console.log(`  - Embedding model: ${OLLAMA_EMBEDDING_MODEL}`)
            await startAllOllamaContainers()
            console.log(`Ollama LLM ready at ${OLLAMA_BASE_URL}`)
            console.log(`Ollama Embedding ready at ${OLLAMA_EMBEDDING_BASE_URL}`)
        }

        // 3. Start Flowise server (connects to PostgreSQL)
        await startTestServer()

        // 4. Setup test data
        const dataSource = getDataSource()
        if (dataSource) {
            await setupTestData(dataSource)
        } else {
            throw new Error('DataSource not available after server start')
        }

        console.log(`\n✅ E2E API infrastructure ready at ${SERVER_BASE_URL}\n`)
    } catch (error) {
        console.error('\n❌ Failed to setup E2E API infrastructure:', error)
        throw error
    }
}
