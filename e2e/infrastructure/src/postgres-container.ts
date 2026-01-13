import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql'

let container: StartedPostgreSqlContainer | null = null

// Fixed ports for E2E tests - no dynamic state sharing needed
export const POSTGRES_PORT = 5433
export const POSTGRES_HOST = 'localhost'
export const POSTGRES_DATABASE = 'flowise_test'
export const POSTGRES_USERNAME = 'flowise'
export const POSTGRES_PASSWORD = 'flowise_test_password'

export interface PostgresConnectionConfig {
    host: string
    port: number
    database: string
    username: string
    password: string
}

/**
 * Returns the fixed PostgreSQL connection config.
 * No need to wait for container - ports are predetermined.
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
 * Uses a fixed host port (5433) so tests know the connection details in advance.
 */
export async function startPostgresContainer(): Promise<PostgresConnectionConfig> {
    if (container) {
        console.log('PostgreSQL container already running, reusing...')
        return getPostgresConfig()
    }

    console.log(`Starting PostgreSQL container on port ${POSTGRES_PORT}...`)
    container = await new PostgreSqlContainer('postgres:15-alpine')
        .withDatabase(POSTGRES_DATABASE)
        .withUsername(POSTGRES_USERNAME)
        .withPassword(POSTGRES_PASSWORD)
        .withExposedPorts({ container: 5432, host: POSTGRES_PORT })
        .start()

    console.log(`PostgreSQL container started at ${POSTGRES_HOST}:${POSTGRES_PORT}`)
    return getPostgresConfig()
}

/**
 * Stops the PostgreSQL container.
 */
export async function stopPostgresContainer(): Promise<void> {
    if (container) {
        console.log('Stopping PostgreSQL container...')
        await container.stop()
        container = null
        console.log('PostgreSQL container stopped')
    }
}

/**
 * Returns the running container instance (for advanced usage).
 */
export function getContainer(): StartedPostgreSqlContainer | null {
    return container
}
