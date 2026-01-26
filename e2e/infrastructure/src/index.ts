// =============================================================================
// Configuration exports
// =============================================================================

export {
    // PostgreSQL
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DATABASE,
    POSTGRES_USERNAME,
    POSTGRES_PASSWORD,
    // Redis
    REDIS_HOST,
    REDIS_PORT,
    REDIS_URL,
    // Qdrant
    QDRANT_HOST,
    QDRANT_PORT,
    QDRANT_URL,
    // Server
    SERVER_HOST,
    SERVER_PORT,
    SERVER_BASE_URL,
    // UI
    UI_PORT,
    UI_BASE_URL,
    // LLM Provider config (OpenAI or Ollama)
    USE_OPENAI,
    OPENAI_API_KEY,
    OPENAI_MODEL,
    OPENAI_EMBEDDING_MODEL,
    getLLMConfig,
    getEmbeddingConfig,
    type LLMConfig,
    type EmbeddingConfig,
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
    TEST_ADMIN_PASSWORD,
    // Unblu Mock Server
    UNBLU_MOCK_HOST,
    UNBLU_MOCK_PORT,
    UNBLU_PRISM_PORT,
    UNBLU_MOCK_BASE_URL,
    UNBLU_OPENAPI_SPEC_PATH,
    // HTTPBin Mock Server
    HTTPBIN_MOCK_HOST,
    HTTPBIN_MOCK_PORT,
    HTTPBIN_MOCK_BASE_URL
} from './config'

// =============================================================================
// Container exports
// =============================================================================

export {
    startPostgresContainer,
    stopPostgresContainer,
    getContainer,
    type PostgresConnectionConfig
} from './postgres-container'

export {
    startRedisContainer,
    stopRedisContainer,
    getRedisContainer,
    getRedisConfig,
    type RedisConnectionConfig
} from './redis-container'

export {
    startQdrantContainer,
    stopQdrantContainer,
    getQdrantContainer,
    getQdrantConfig,
    type QdrantConnectionConfig
} from './qdrant-container'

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

// =============================================================================
// Server & Data exports
// =============================================================================

export {
    startTestServer,
    stopTestServer,
    getAppInstance,
    getDataSource,
    enableRedis,
    enableQdrant
} from './test-server'

export { cleanDatabase } from './database-cleaner'

export {
    setupTestData,
    TEST_IDS,
    type TestData
} from './test-data'

export { logger } from './logger'

// =============================================================================
// Unblu Mock Server exports
// =============================================================================

export {
    startUnbluMockServer,
    stopUnbluMockServer,
    getUnbluMockServerUrl,
    isUnbluMockServerRunning,
    getUnbluMockConfig,
    type UnbluMockConfig
} from './unblu-mock-server'

// =============================================================================
// HTTPBin Mock Server exports (local replacement for httpbin.org)
// =============================================================================

export {
    startHttpBinMockServer,
    stopHttpBinMockServer,
    getHttpBinMockUrl,
    isHttpBinMockRunning
} from './httpbin-mock-server'
