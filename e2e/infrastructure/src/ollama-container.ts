import { OllamaContainer, StartedOllamaContainer } from '@testcontainers/ollama'
import {
    OLLAMA_HOST,
    OLLAMA_PORT,
    OLLAMA_MODEL,
    OLLAMA_EMBEDDING_HOST,
    OLLAMA_EMBEDDING_PORT,
    OLLAMA_EMBEDDING_MODEL
} from './config'
import { logger } from './logger'

/**
 * Configuration for an Ollama instance.
 */
export interface OllamaConnectionConfig {
    host: string
    port: number
    baseUrl: string
    model: string
}

/**
 * Type of Ollama container.
 */
export type OllamaContainerType = 'llm' | 'embedding'

/**
 * Internal configuration for container management.
 */
interface ContainerConfig {
    type: OllamaContainerType
    host: string
    port: number
    model: string
}

// Pre-computed cached image names for each container type
const CACHED_IMAGE_NAMES = {
    llm: `flowise-e2e-ollama-${OLLAMA_MODEL.replace(':', '-')}`,
    embedding: `flowise-e2e-ollama-${OLLAMA_EMBEDDING_MODEL.replace(':', '-')}`
} as const

// Container instances for LLM and Embedding
const containers: Record<OllamaContainerType, StartedOllamaContainer | null> = {
    llm: null,
    embedding: null
}

/**
 * Checks if a cached Docker image exists.
 */
async function cachedImageExists(imageName: string): Promise<boolean> {
    try {
        const { execSync } = await import('child_process')
        const result = execSync(`docker images -q ${imageName} 2>/dev/null`, { encoding: 'utf-8' })
        return result.trim().length > 0
    } catch {
        return false
    }
}

/**
 * Builds connection config from container configuration.
 */
function buildConnectionConfig(config: ContainerConfig): OllamaConnectionConfig {
    return {
        host: config.host,
        port: config.port,
        baseUrl: `http://${config.host}:${config.port}`,
        model: config.model
    }
}

/**
 * Starts an Ollama container with the specified configuration.
 *
 * On first run:
 * - Starts a fresh ollama container
 * - Pulls the model (takes a few minutes)
 * - Commits the container to a cached image for faster subsequent runs
 *
 * On subsequent runs:
 * - Uses the cached image with pre-loaded model (fast startup)
 */
async function startContainer(config: ContainerConfig): Promise<OllamaConnectionConfig> {
    const { type, port, model } = config
    const typeLabel = type === 'llm' ? 'LLM' : 'Embedding'

    if (containers[type]) {
        logger.info(`Ollama ${typeLabel} container already running, reusing...`)
        return buildConnectionConfig(config)
    }

    const cachedImageName = CACHED_IMAGE_NAMES[type]
    const hasCachedImage = await cachedImageExists(cachedImageName)

    if (hasCachedImage) {
        logger.info(`Starting Ollama ${typeLabel} from cached image ${cachedImageName}...`)
        containers[type] = await new OllamaContainer(cachedImageName)
            .withExposedPorts({ container: 11434, host: port })
            .start()
        logger.info(`Ollama ${typeLabel} started from cache at ${buildConnectionConfig(config).baseUrl}`)
    } else {
        logger.info(`Starting fresh Ollama ${typeLabel} container on port ${port}...`)
        containers[type] = await new OllamaContainer('ollama/ollama:latest')
            .withExposedPorts({ container: 11434, host: port })
            .start()

        logger.info(`Pulling ${typeLabel} model ${model}... (this may take a few minutes on first run)`)
        const pullResult = await containers[type]!.exec(['ollama', 'pull', model])
        if (pullResult.exitCode !== 0) {
            throw new Error(`Failed to pull ${typeLabel} model: ${pullResult.output}`)
        }
        logger.info(`${typeLabel} model ${model} pulled successfully`)

        logger.info(`Caching ${typeLabel} container as ${cachedImageName}...`)
        await containers[type]!.commitToImage(cachedImageName)
        logger.info(`Cached ${typeLabel} image created: ${cachedImageName}`)
    }

    const connectionConfig = buildConnectionConfig(config)
    logger.info(`Ollama ${typeLabel} ready at ${connectionConfig.baseUrl} with model ${connectionConfig.model}`)
    return connectionConfig
}

/**
 * Stops an Ollama container of the specified type.
 */
async function stopContainer(type: OllamaContainerType): Promise<void> {
    const typeLabel = type === 'llm' ? 'LLM' : 'Embedding'

    if (containers[type]) {
        logger.info(`Stopping Ollama ${typeLabel} container...`)
        await containers[type]!.stop()
        containers[type] = null
        logger.info(`Ollama ${typeLabel} container stopped`)
    }
}

/**
 * Checks if an Ollama container is ready and the model is available.
 */
async function isContainerReady(type: OllamaContainerType, config: OllamaConnectionConfig): Promise<boolean> {
    if (!containers[type]) return false

    try {
        const response = await fetch(`${config.baseUrl}/api/tags`)
        if (!response.ok) return false

        const data = await response.json()
        const models = data.models || []
        const modelPrefix = config.model.split(':')[0]
        return models.some((m: { name: string }) => m.name.startsWith(modelPrefix))
    } catch {
        return false
    }
}

// =============================================================================
// LLM Container (for chat/completion)
// =============================================================================

const LLM_CONFIG: ContainerConfig = {
    type: 'llm',
    host: OLLAMA_HOST,
    port: OLLAMA_PORT,
    model: OLLAMA_MODEL
}

/**
 * Returns the Ollama LLM connection config.
 */
export function getOllamaConfig(): OllamaConnectionConfig {
    return buildConnectionConfig(LLM_CONFIG)
}

/**
 * Starts an Ollama container for LLM testing (chat/completion).
 * Uses qwen2:1.5b (936MB) - small but capable for intent classification and testing.
 */
export function startOllamaContainer(): Promise<OllamaConnectionConfig> {
    return startContainer(LLM_CONFIG)
}

/**
 * Stops the Ollama LLM container.
 */
export function stopOllamaContainer(): Promise<void> {
    return stopContainer('llm')
}

/**
 * Returns the running LLM container instance (for advanced usage).
 */
export function getOllamaContainer(): StartedOllamaContainer | null {
    return containers.llm
}

/**
 * Checks if Ollama LLM is ready and the model is available.
 */
export function isOllamaReady(): Promise<boolean> {
    return isContainerReady('llm', getOllamaConfig())
}

// =============================================================================
// Embedding Container (for vector/RAG testing)
// =============================================================================

const EMBEDDING_CONFIG: ContainerConfig = {
    type: 'embedding',
    host: OLLAMA_EMBEDDING_HOST,
    port: OLLAMA_EMBEDDING_PORT,
    model: OLLAMA_EMBEDDING_MODEL
}

/**
 * Returns the Ollama Embedding connection config.
 */
export function getOllamaEmbeddingConfig(): OllamaConnectionConfig {
    return buildConnectionConfig(EMBEDDING_CONFIG)
}

/**
 * Starts an Ollama container for embedding testing (vector/RAG).
 * Uses nomic-embed-text (274MB) - small but high-quality embeddings.
 */
export function startOllamaEmbeddingContainer(): Promise<OllamaConnectionConfig> {
    return startContainer(EMBEDDING_CONFIG)
}

/**
 * Stops the Ollama Embedding container.
 */
export function stopOllamaEmbeddingContainer(): Promise<void> {
    return stopContainer('embedding')
}

/**
 * Returns the running Embedding container instance (for advanced usage).
 */
export function getOllamaEmbeddingContainer(): StartedOllamaContainer | null {
    return containers.embedding
}

/**
 * Checks if Ollama Embedding is ready and the model is available.
 */
export function isOllamaEmbeddingReady(): Promise<boolean> {
    return isContainerReady('embedding', getOllamaEmbeddingConfig())
}

// =============================================================================
// Convenience functions for starting/stopping all containers
// =============================================================================

/**
 * Starts both Ollama containers (LLM and Embedding) in parallel.
 */
export async function startAllOllamaContainers(): Promise<{
    llm: OllamaConnectionConfig
    embedding: OllamaConnectionConfig
}> {
    logger.info('Starting all Ollama containers...')
    const [llm, embedding] = await Promise.all([startOllamaContainer(), startOllamaEmbeddingContainer()])
    logger.info('All Ollama containers started')
    return { llm, embedding }
}

/**
 * Stops all Ollama containers.
 */
export async function stopAllOllamaContainers(): Promise<void> {
    logger.info('Stopping all Ollama containers...')
    await Promise.all([stopOllamaContainer(), stopOllamaEmbeddingContainer()])
    logger.info('All Ollama containers stopped')
}
