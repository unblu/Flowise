import http from 'http'
import {
    POSTGRES_HOST,
    POSTGRES_PORT,
    POSTGRES_DATABASE,
    POSTGRES_USERNAME,
    POSTGRES_PASSWORD,
    REDIS_URL,
    QDRANT_URL,
    SERVER_PORT,
    USE_OPENAI,
    OPENAI_API_KEY,
    OLLAMA_BASE_URL,
    OLLAMA_EMBEDDING_BASE_URL
} from './config'
import { logger } from './logger'

let serverInstance: http.Server | null = null
let appInstance: any = null
let redisEnabled = false
let qdrantEnabled = false

/**
 * Enable Redis for this test run.
 * Call this BEFORE startTestServer() to enable Redis features.
 */
export function enableRedis(): void {
    redisEnabled = true
}

/**
 * Enable Qdrant for this test run.
 * Call this BEFORE startTestServer() to enable Qdrant vector store.
 */
export function enableQdrant(): void {
    qdrantEnabled = true
}

/**
 * Configures environment variables for the Flowise server.
 * CRITICAL: Must be called BEFORE importing the server module,
 * because TypeORM's DataSource reads env vars at module load time.
 */
function configureEnvironment(): void {
    // Database configuration
    process.env.DATABASE_TYPE = 'postgres'
    process.env.DATABASE_HOST = POSTGRES_HOST
    process.env.DATABASE_PORT = String(POSTGRES_PORT)
    process.env.DATABASE_NAME = POSTGRES_DATABASE
    process.env.DATABASE_USER = POSTGRES_USERNAME
    process.env.DATABASE_PASSWORD = POSTGRES_PASSWORD

    // Server configuration
    process.env.PORT = String(SERVER_PORT)

    // Redis configuration (only when enabled)
    if (redisEnabled) {
        process.env.REDIS_URL = REDIS_URL
        logger.info(`Redis enabled: ${REDIS_URL}`)
    } else {
        // Ensure no Redis connection
        delete process.env.REDIS_URL
        delete process.env.REDIS_HOST
        delete process.env.REDIS_PORT
        logger.info('Redis disabled')
    }

    // Qdrant configuration (only when enabled)
    if (qdrantEnabled) {
        process.env.QDRANT_URL = QDRANT_URL
        logger.info(`Qdrant enabled: ${QDRANT_URL}`)
    } else {
        delete process.env.QDRANT_URL
        logger.info('Qdrant disabled')
    }

    // LLM Provider configuration
    if (USE_OPENAI) {
        // OpenAI configuration - use real OpenAI API
        process.env.OPENAI_API_KEY = OPENAI_API_KEY
        logger.info('LLM Provider: OpenAI (using OPENAI_API_KEY)')
    } else {
        // Ollama configuration - set base URLs for Ollama containers
        process.env.OLLAMA_BASE_URL = OLLAMA_BASE_URL
        process.env.OLLAMA_EMBEDDING_BASE_URL = OLLAMA_EMBEDDING_BASE_URL
        logger.info(`LLM Provider: Ollama at ${OLLAMA_BASE_URL}`)
        logger.info(`Embedding Provider: Ollama at ${OLLAMA_EMBEDDING_BASE_URL}`)
    }

    // Test-specific settings
    process.env.FLOWISE_SECRETKEY_OVERWRITE = 'e2e-test-encryption-key-min-32-chars'
    process.env.LOG_LEVEL = 'error' // Reduce log noise during tests
    process.env.DEBUG = 'false'

    // Disable telemetry in tests
    process.env.DISABLE_FLOWISE_TELEMETRY = 'true'
}

/**
 * Starts the Flowise server programmatically.
 * Uses dynamic import to ensure environment is configured first.
 */
export async function startTestServer(): Promise<void> {
    if (serverInstance) {
        logger.info(`Test server already running on port ${SERVER_PORT}, reusing...`)
        return
    }

    // Configure environment BEFORE importing
    configureEnvironment()

    logger.info(`Starting Flowise server on port ${SERVER_PORT}...`)

    // Dynamic import ensures env vars are set before DataSource initialization
    // Use relative path to avoid workspace symlink resolution issues with Playwright
    const serverModule = await import('../../../packages/server/dist/index.js')
    const { App, setInstance } = serverModule

    appInstance = new App()

    // Register the instance so getRunningExpressApp() works
    setInstance(appInstance)

    await appInstance.initDatabase()
    await appInstance.config()

    return new Promise((resolve, reject) => {
        serverInstance = http.createServer(appInstance.app)

        serverInstance.on('error', (err: NodeJS.ErrnoException) => {
            if (err.code === 'EADDRINUSE') {
                logger.error(`Port ${SERVER_PORT} is already in use`)
            }
            reject(err)
        })

        serverInstance.listen(SERVER_PORT, () => {
            logger.info(`Flowise server started on port ${SERVER_PORT}`)
            resolve()
        })
    })
}

/**
 * Stops the Flowise test server.
 * Ensures proper cleanup sequence: HTTP server → App (incl. DB) → null references
 */
export async function stopTestServer(): Promise<void> {
    // 1. Close HTTP server first (stop accepting new requests)
    if (serverInstance) {
        await new Promise<void>((resolve) => {
            serverInstance!.close(() => {
                logger.info('HTTP server closed')
                resolve()
            })
        })
        serverInstance = null
    }

    // 2. Stop the app (closes database connections, redis, etc.)
    if (appInstance) {
        try {
            await appInstance.stopApp()
            logger.info('Flowise app stopped')
        } catch (err) {
            logger.warn({ err }, 'Error stopping app')
        }
        appInstance = null
    }

    // 3. Reset state for next test run
    redisEnabled = false
    qdrantEnabled = false

    // 4. Wait for all database connections to fully close
    // pg-pool needs time to release idle connections after DataSource.destroy()
    await new Promise((resolve) => setTimeout(resolve, 500))

    logger.info('Test server cleanup complete')
}

/**
 * Returns the running App instance.
 * Useful for accessing DataSource for database operations.
 */
export function getAppInstance(): any {
    return appInstance
}

/**
 * Returns the DataSource from the running server.
 */
export function getDataSource(): any {
    return appInstance?.AppDataSource ?? null
}
