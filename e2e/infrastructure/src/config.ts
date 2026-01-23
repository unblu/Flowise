/**
 * E2E Test Configuration
 *
 * This module provides configuration constants for E2E tests, including database,
 * server, UI, and Ollama container settings. Each test suite (UI or API) uses
 * fixed ports to enable parallel execution without conflicts.
 *
 * Port Allocation Strategy:
 * - UI suite: Higher port numbers (3002, 5435, 11435, 11437)
 * - API suite: Lower port numbers (3001, 5434, 11434, 11436)
 *
 * Environment Variables:
 * - E2E_TEST_SUITE: Set to 'ui' or 'api' to select the test suite (default: 'ui')
 */

/**
 * Port configuration for each test suite.
 * Ports are carefully chosen to avoid conflicts with common development ports.
 */
const SUITE_PORTS = {
    ui: { server: 3002, postgres: 5435, ollama: 11435, ollamaEmbedding: 11437 },
    api: { server: 3001, postgres: 5434, ollama: 11434, ollamaEmbedding: 11436 }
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
// Ollama LLM Configuration (chat/completion testing)
// =============================================================================

/** Ollama LLM host (always localhost for test containers) */
export const OLLAMA_HOST = 'localhost'
/** Ollama LLM port (varies by test suite) */
export const OLLAMA_PORT = suiteConfig.ollama
/** Full Ollama LLM base URL for API calls */
export const OLLAMA_BASE_URL = `http://${OLLAMA_HOST}:${OLLAMA_PORT}`
/** Ollama LLM model - qwen2:0.5b is very small (352MB) for fast testing */
export const OLLAMA_MODEL = 'qwen2:0.5b'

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
// Test Credentials
// =============================================================================

/** Default test admin display name */
export const TEST_ADMIN_NAME = 'Test Admin'
/** Default test admin email */
export const TEST_ADMIN_EMAIL = 'admin@test.com'
/** Default test admin password */
export const TEST_ADMIN_PASSWORD = 'TestPass123!'
