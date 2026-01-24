/**
 * Test configuration for API E2E tests.
 *
 * API tests use port 3001 (set via E2E_TEST_SUITE=api in package.json).
 * UI tests use port 3000 (default).
 *
 * Port assignments for E2E_TEST_SUITE=api:
 * - Server: 3001
 * - PostgreSQL: 5434
 * - Redis: 6380
 * - Qdrant: 6334
 * - Ollama LLM: 11434
 * - Ollama Embedding: 11436
 *
 * LLM Provider: If OPENAI_API_KEY is set, OpenAI is used. Otherwise, Ollama.
 *
 * NOTE: This file intentionally duplicates some configuration from e2e-infrastructure.
 * We cannot import from e2e-infrastructure here because it pulls in testcontainers,
 * which has ESM-only dependencies (uuid) that Jest cannot parse.
 */

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || ''
const USE_OPENAI = Boolean(OPENAI_API_KEY)

export const config = {
    // API tests run on port 3001 to avoid conflicts with UI tests
    baseUrl: 'http://localhost:3001',
    testUser: {
        email: 'admin@test.com',
        password: 'TestPass123!'
    },
    // Infrastructure URLs (matches e2e-infrastructure/src/config.ts for api suite)
    qdrantUrl: 'http://localhost:6334',

    // LLM Provider configuration
    useOpenAI: USE_OPENAI,
    openAI: {
        apiKey: OPENAI_API_KEY,
        model: 'gpt-4o-mini',
        embeddingModel: 'text-embedding-3-small'
    },
    ollama: {
        baseUrl: 'http://localhost:11434',
        embeddingBaseUrl: 'http://localhost:11436',
        model: 'qwen2:1.5b',
        embeddingModel: 'nomic-embed-text'
    }
}

/**
 * Get embedding configuration for tests.
 * Returns the appropriate config based on OPENAI_API_KEY availability.
 */
export function getEmbeddingConfig(): {
    embeddingName: string
    embeddingConfig: Record<string, unknown>
    credentialNeeded: boolean
} {
    if (USE_OPENAI) {
        return {
            embeddingName: 'openAIEmbeddings',
            embeddingConfig: {
                modelName: config.openAI.embeddingModel
            },
            credentialNeeded: true
        }
    }
    return {
        embeddingName: 'ollamaEmbedding',
        embeddingConfig: {
            baseUrl: config.ollama.embeddingBaseUrl,
            modelName: config.ollama.embeddingModel
        },
        credentialNeeded: false
    }
}
