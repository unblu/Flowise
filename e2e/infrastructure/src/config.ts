/**
 * E2E Test Configuration
 *
 * This module provides configuration constants for E2E tests, including database,
 * server, UI, Redis, Qdrant, and LLM (OpenAI/Ollama) settings. Each test suite (UI or API)
 * uses fixed ports to enable parallel execution without conflicts.
 *
 * Port Allocation Strategy:
 * - UI suite: Higher port numbers (3002, 5435, 6381, 6335, 11435, 11437)
 * - API suite: Lower port numbers (3001, 5434, 6380, 6334, 11434, 11436)
 *
 * Environment Variables:
 * - E2E_TEST_SUITE: Set to 'ui' or 'api' to select the test suite (default: 'ui')
 * - OPENAI_API_KEY: If set, OpenAI is used for LLM tests (faster). Otherwise, Ollama.
 */

/**
 * Port configuration for each test suite.
 * Ports are carefully chosen to avoid conflicts with common development ports.
 */
const SUITE_PORTS = {
    ui: { server: 3002, postgres: 5435, redis: 6381, qdrant: 6335, ollama: 11435, ollamaEmbedding: 11437, unbluMock: 4012, unbluPrism: 4013, httpBinMock: 4021 },
    api: { server: 3001, postgres: 5434, redis: 6380, qdrant: 6334, ollama: 11434, ollamaEmbedding: 11436, unbluMock: 4010, unbluPrism: 4011, httpBinMock: 4020 }
} as const

type TestSuite = keyof typeof SUITE_PORTS
const testSuite = (process.env.E2E_TEST_SUITE || 'ui') as TestSuite
const suiteConfig = SUITE_PORTS[testSuite] ?? SUITE_PORTS.ui

// =============================================================================
// PostgreSQL Configuration
// =============================================================================

/** PostgreSQL host (always localhost for test containers) */
export const POSTGRES_HOST = 'localhost'
/** PostgreSQL port (varies by test suite) */
export const POSTGRES_PORT = suiteConfig.postgres
/** PostgreSQL database name for tests */
export const POSTGRES_DATABASE = 'flowise_test'
/** PostgreSQL username for tests */
export const POSTGRES_USERNAME = 'flowise'
/** PostgreSQL password for tests */
export const POSTGRES_PASSWORD = 'flowise_test_password'

// =============================================================================
// Server Configuration
// =============================================================================

/** Server host (always localhost for tests) */
export const SERVER_HOST = 'localhost'
/** Server port (varies by test suite) */
export const SERVER_PORT = suiteConfig.server
/** Full server base URL for API calls */
export const SERVER_BASE_URL = `http://${SERVER_HOST}:${SERVER_PORT}`

// =============================================================================
// UI Configuration (Playwright / Vite dev server)
// =============================================================================

/** UI dev server port (fixed, shared across suites) */
export const UI_PORT = 8080
/** Full UI base URL for browser navigation */
export const UI_BASE_URL = `http://${SERVER_HOST}:${UI_PORT}`

// =============================================================================
// Redis Configuration (for BullMQ scheduled jobs)
// =============================================================================

/** Redis host (always localhost for test containers) */
export const REDIS_HOST = 'localhost'
/** Redis port (varies by test suite) */
export const REDIS_PORT = suiteConfig.redis
/** Full Redis URL for connection */
export const REDIS_URL = `redis://${REDIS_HOST}:${REDIS_PORT}`

// =============================================================================
// Qdrant Configuration (for vector store)
// =============================================================================

/** Qdrant host (always localhost for test containers) */
export const QDRANT_HOST = 'localhost'
/** Qdrant port (varies by test suite) */
export const QDRANT_PORT = suiteConfig.qdrant
/** Full Qdrant URL for connection */
export const QDRANT_URL = `http://${QDRANT_HOST}:${QDRANT_PORT}`

// =============================================================================
// LLM Provider Configuration
// =============================================================================
// If OPENAI_API_KEY is set, use OpenAI for faster tests.
// Otherwise, fall back to Ollama (requires Docker).

/** Check if OpenAI API key is available from environment */
export const OPENAI_API_KEY = process.env.OPENAI_API_KEY || ''
/** Whether to use OpenAI instead of Ollama */
export const USE_OPENAI = Boolean(OPENAI_API_KEY)
/** OpenAI model for testing - gpt-4o-mini is fast and cheap */
export const OPENAI_MODEL = 'gpt-4o-mini'
/** OpenAI embedding model */
export const OPENAI_EMBEDDING_MODEL = 'text-embedding-3-small'

/**
 * LLM configuration that works with both OpenAI and Ollama.
 * Tests should use this to configure LLM nodes.
 */
export interface LLMConfig {
    provider: 'chatOpenAI' | 'chatOllama'
    model: string
    baseUrl?: string
    apiKey?: string
}

/**
 * Get the LLM configuration for tests.
 * Uses OpenAI if OPENAI_API_KEY is set, otherwise Ollama.
 */
export function getLLMConfig(): LLMConfig {
    if (USE_OPENAI) {
        return {
            provider: 'chatOpenAI',
            model: OPENAI_MODEL,
            apiKey: OPENAI_API_KEY
        }
    }
    return {
        provider: 'chatOllama',
        model: OLLAMA_MODEL,
        baseUrl: OLLAMA_BASE_URL
    }
}

/**
 * Embedding configuration that works with both OpenAI and Ollama.
 * Tests should use this to configure embedding nodes.
 */
export interface EmbeddingConfig {
    provider: 'openAIEmbeddings' | 'ollamaEmbeddings'
    model: string
    baseUrl?: string
    apiKey?: string
}

/**
 * Get the Embedding configuration for tests.
 * Uses OpenAI if OPENAI_API_KEY is set, otherwise Ollama.
 */
export function getEmbeddingConfig(): EmbeddingConfig {
    if (USE_OPENAI) {
        return {
            provider: 'openAIEmbeddings',
            model: OPENAI_EMBEDDING_MODEL,
            apiKey: OPENAI_API_KEY
        }
    }
    return {
        provider: 'ollamaEmbeddings',
        model: OLLAMA_EMBEDDING_MODEL,
        baseUrl: OLLAMA_EMBEDDING_BASE_URL
    }
}

// =============================================================================
// Ollama LLM Configuration (chat/completion testing)
// =============================================================================

/** Ollama LLM host (always localhost for test containers) */
export const OLLAMA_HOST = 'localhost'
/** Ollama LLM port (varies by test suite) */
export const OLLAMA_PORT = suiteConfig.ollama
/** Full Ollama LLM base URL for API calls */
export const OLLAMA_BASE_URL = `http://${OLLAMA_HOST}:${OLLAMA_PORT}`
/** Ollama LLM model - qwen2:1.5b provides good balance of size (936MB) and capability for testing */
export const OLLAMA_MODEL = 'qwen2:1.5b'

// =============================================================================
// Ollama Embedding Configuration (vector/RAG testing)
// =============================================================================

/** Ollama Embedding host (always localhost for test containers) */
export const OLLAMA_EMBEDDING_HOST = 'localhost'
/** Ollama Embedding port (varies by test suite) */
export const OLLAMA_EMBEDDING_PORT = suiteConfig.ollamaEmbedding
/** Full Ollama Embedding base URL for API calls */
export const OLLAMA_EMBEDDING_BASE_URL = `http://${OLLAMA_EMBEDDING_HOST}:${OLLAMA_EMBEDDING_PORT}`
/** Ollama Embedding model - nomic-embed-text is small (274MB) with high-quality embeddings */
export const OLLAMA_EMBEDDING_MODEL = 'nomic-embed-text'

// =============================================================================
// Unblu Mock Server Configuration (OpenAPI-based mock)
// =============================================================================

/** Unblu Mock Server host (always localhost) */
export const UNBLU_MOCK_HOST = 'localhost'
/** Unblu Mock Server port - external proxy port (varies by test suite) */
export const UNBLU_MOCK_PORT = suiteConfig.unbluMock
/** Unblu Mock Server internal Prism port (varies by test suite) */
export const UNBLU_PRISM_PORT = suiteConfig.unbluPrism
/** Full Unblu Mock Server base URL - use this as unbluBaseUrl in credentials */
export const UNBLU_MOCK_BASE_URL = `http://${UNBLU_MOCK_HOST}:${UNBLU_MOCK_PORT}`
/** Path to Unblu OpenAPI specification */
export const UNBLU_OPENAPI_SPEC_PATH = '../../../api-reference/unblu-openapi.yaml'

// =============================================================================
// HTTPBin Mock Server Configuration (local replacement for httpbin.org)
// =============================================================================

/** HTTPBin Mock Server host (always localhost) */
export const HTTPBIN_MOCK_HOST = 'localhost'
/** HTTPBin Mock Server port (varies by test suite) */
export const HTTPBIN_MOCK_PORT = suiteConfig.httpBinMock
/** Full HTTPBin Mock Server base URL - use this instead of httpbin.org */
export const HTTPBIN_MOCK_BASE_URL = `http://${HTTPBIN_MOCK_HOST}:${HTTPBIN_MOCK_PORT}`

// =============================================================================
// Test Credentials
// =============================================================================

/** Default test admin display name */
export const TEST_ADMIN_NAME = 'Test Admin'
/** Default test admin email */
export const TEST_ADMIN_EMAIL = 'admin@test.com'
/** Default test admin password */
export const TEST_ADMIN_PASSWORD = 'TestPass123!'
