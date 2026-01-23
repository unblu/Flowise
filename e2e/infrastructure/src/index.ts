export {
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DATABASE,
    POSTGRES_USERNAME,
    POSTGRES_PASSWORD,
    SERVER_HOST,
    SERVER_PORT,
    SERVER_BASE_URL,
    UI_PORT,
    UI_BASE_URL,
    // LLM Provider config (OpenAI or Ollama)
    USE_OPENAI,
    OPENAI_API_KEY,
    OPENAI_MODEL,
    getLLMConfig,
    type LLMConfig,
    // LLM Ollama config
    OLLAMA_HOST,
    OLLAMA_PORT,
    OLLAMA_BASE_URL,
    OLLAMA_MODEL,
    // Embedding Ollama config
    OLLAMA_EMBEDDING_HOST,
    OLLAMA_EMBEDDING_PORT,
    OLLAMA_EMBEDDING_BASE_URL,
    OLLAMA_EMBEDDING_MODEL,
    // Test credentials
    TEST_ADMIN_NAME,
    TEST_ADMIN_EMAIL,
    TEST_ADMIN_PASSWORD
} from './config'

export {
    startPostgresContainer,
    stopPostgresContainer,
    getContainer,
    type PostgresConnectionConfig
} from './postgres-container'

// LLM Ollama container
export {
    startOllamaContainer,
    stopOllamaContainer,
    getOllamaContainer,
    getOllamaConfig,
    isOllamaReady
} from './ollama-container'

// Embedding Ollama container
export {
    startOllamaEmbeddingContainer,
    stopOllamaEmbeddingContainer,
    getOllamaEmbeddingContainer,
    getOllamaEmbeddingConfig,
    isOllamaEmbeddingReady,
    // Convenience functions
    startAllOllamaContainers,
    stopAllOllamaContainers
} from './ollama-container'

export type { OllamaConnectionConfig, OllamaContainerType } from './ollama-container'

export {
    startTestServer,
    stopTestServer,
    getAppInstance,
    getDataSource
} from './test-server'

export { cleanDatabase } from './database-cleaner'

export {
    setupTestData,
    TEST_IDS,
    type TestData
} from './test-data'

export { logger } from './logger'
