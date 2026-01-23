import { GenericContainer, StartedTestContainer, Wait } from 'testcontainers'
import { REDIS_HOST, REDIS_PORT, REDIS_URL } from './config'
import { logger } from './logger'

let container: StartedTestContainer | null = null

export interface RedisConnectionConfig {
    host: string
    port: number
    url: string
}

/**
 * Returns the Redis connection config.
 */
export function getRedisConfig(): RedisConnectionConfig {
    return {
        host: REDIS_HOST,
        port: REDIS_PORT,
        url: REDIS_URL
    }
}

/**
 * Starts a Redis container for E2E tests.
 * Uses fixed port per test suite (configured via E2E_TEST_SUITE env var).
 *
 * Redis is required for:
 * - BullMQ job queues (scheduled document store upserts)
 * - Queue mode (distributed processing)
 */
export async function startRedisContainer(): Promise<RedisConnectionConfig> {
    if (container) {
        logger.info('Redis container already running, reusing...')
        return getRedisConfig()
    }

    logger.info(`Starting Redis container on port ${REDIS_PORT}...`)
    container = await new GenericContainer('redis:7-alpine')
        .withExposedPorts({ container: 6379, host: REDIS_PORT })
        .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
        .withCommand(['redis-server', '--appendonly', 'yes'])
        .start()

    const config = getRedisConfig()
    logger.info(`Redis container started at ${config.url}`)
    return config
}

/**
 * Stops the Redis container.
 */
export async function stopRedisContainer(): Promise<void> {
    if (container) {
        logger.info('Stopping Redis container...')
        await container.stop()
        container = null
        logger.info('Redis container stopped')
    }
}

/**
 * Returns the running container instance (for advanced usage).
 */
export function getRedisContainer(): StartedTestContainer | null {
    return container
}
