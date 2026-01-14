import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql'
import {
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DATABASE,
    POSTGRES_USERNAME,
    POSTGRES_PASSWORD
} from './config'
import { logger } from './logger'

let container: StartedPostgreSqlContainer | null = null

export interface PostgresConnectionConfig {
    host: string
    port: number
    database: string
    username: string
    password: string
}

/**
 * Returns the PostgreSQL connection config.
 */
export function getPostgresConfig(): PostgresConnectionConfig {
    return {
        host: POSTGRES_HOST,
        port: POSTGRES_PORT,
        database: POSTGRES_DATABASE,
        username: POSTGRES_USERNAME,
        password: POSTGRES_PASSWORD
    }
}

/**
 * Starts a PostgreSQL container for E2E tests.
 * Uses fixed port per test suite (configured via E2E_TEST_SUITE env var).
 */
export async function startPostgresContainer(): Promise<PostgresConnectionConfig> {
    if (container) {
        logger.info('PostgreSQL container already running, reusing...')
        return getPostgresConfig()
    }

    logger.info(`Starting PostgreSQL container on port ${POSTGRES_PORT}...`)
    container = await new PostgreSqlContainer('postgres:15-alpine')
        .withDatabase(POSTGRES_DATABASE)
        .withUsername(POSTGRES_USERNAME)
        .withPassword(POSTGRES_PASSWORD)
        .withExposedPorts({ container: 5432, host: POSTGRES_PORT })
        .start()

    const config = getPostgresConfig()
    logger.info(`PostgreSQL container started at ${config.host}:${config.port}`)
    return config
}

/**
 * Stops the PostgreSQL container.
 */
export async function stopPostgresContainer(): Promise<void> {
    if (container) {
        logger.info('Stopping PostgreSQL container...')
        await container.stop()
        container = null
        logger.info('PostgreSQL container stopped')
    }
}

/**
 * Returns the running container instance (for advanced usage).
 */
export function getContainer(): StartedPostgreSqlContainer | null {
    return container
}
