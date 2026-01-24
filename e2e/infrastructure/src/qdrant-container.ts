import { GenericContainer, StartedTestContainer, Wait } from 'testcontainers'
import { QDRANT_HOST, QDRANT_PORT, QDRANT_URL } from './config'
import { logger } from './logger'

let container: StartedTestContainer | null = null

export interface QdrantConnectionConfig {
    host: string
    port: number
    url: string
}

/**
 * Returns the Qdrant connection config.
 */
export function getQdrantConfig(): QdrantConnectionConfig {
    return {
        host: QDRANT_HOST,
        port: QDRANT_PORT,
        url: QDRANT_URL
    }
}

/**
 * Starts a Qdrant container for E2E tests.
 * Uses fixed port per test suite (configured via E2E_TEST_SUITE env var).
 *
 * Qdrant is required for:
 * - Vector store operations in document stores
 * - Testing scheduled document store upserts (happy path)
 */
export async function startQdrantContainer(): Promise<QdrantConnectionConfig> {
    if (container) {
        logger.info('Qdrant container already running, reusing...')
        return getQdrantConfig()
    }

    logger.info(`Starting Qdrant container on port ${QDRANT_PORT}...`)
    container = await new GenericContainer('qdrant/qdrant:v1.7.4')
        .withExposedPorts({ container: 6333, host: QDRANT_PORT })
        .withWaitStrategy(Wait.forHttp('/readyz', 6333).forStatusCode(200))
        .withEnvironment({
            QDRANT__SERVICE__GRPC_PORT: '6334',
            QDRANT__LOG_LEVEL: 'WARN'
        })
        .start()

    const config = getQdrantConfig()
    logger.info(`Qdrant container started at ${config.url}`)
    return config
}

/**
 * Stops the Qdrant container.
 */
export async function stopQdrantContainer(): Promise<void> {
    if (container) {
        logger.info('Stopping Qdrant container...')
        await container.stop()
        container = null
        logger.info('Qdrant container stopped')
    }
}

/**
 * Returns the running container instance (for advanced usage).
 */
export function getQdrantContainer(): StartedTestContainer | null {
    return container
}
