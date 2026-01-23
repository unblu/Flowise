/**
 * LangGraph Checkpointer Factory
 *
 * Development: Uses MemorySaver (in-memory, no dependencies)
 * Production: Uses RedisSaver (persistent, multi-worker safe)
 *
 * Selection is based on:
 * 1. REDIS_URL or REDIS_HOST environment variable being set
 * 2. MODE=queue (indicates production with Redis)
 */

import { MemorySaver } from '@langchain/langgraph'
import { BaseCheckpointSaver } from '@langchain/langgraph-checkpoint'
import logger from '../../logger'

// Lazy import to avoid loading Redis in development
let RedisSaver: typeof import('./RedisSaver').RedisSaver | null = null

/**
 * Check if Redis is configured
 */
export function isRedisConfigured(): boolean {
    return !!(process.env.REDIS_URL || process.env.REDIS_HOST)
}

/**
 * Global checkpointer instance (singleton per chatflow)
 */
const checkpointerCache: Map<string, BaseCheckpointSaver> = new Map()

/**
 * Get or create a checkpointer for a chatflow
 *
 * @param chatflowId - The chatflow ID
 * @returns A checkpointer instance (RedisSaver in production, MemorySaver in development)
 */
export async function getCheckpointer(chatflowId: string): Promise<BaseCheckpointSaver> {
    const cacheKey = chatflowId

    if (checkpointerCache.has(cacheKey)) {
        return checkpointerCache.get(cacheKey)!
    }

    let checkpointer: BaseCheckpointSaver

    if (isRedisConfigured()) {
        try {
            // Lazy load RedisSaver
            if (!RedisSaver) {
                const module = await import('./RedisSaver')
                RedisSaver = module.RedisSaver
            }

            checkpointer = new RedisSaver({
                keyPrefix: `flowise:lg:${chatflowId}:`,
                ttlSeconds: 3600 // 1 hour TTL for checkpoints
            })

            logger.info(`[LangGraph] Using RedisSaver for chatflow ${chatflowId}`)
        } catch (error) {
            logger.warn(`[LangGraph] Failed to create RedisSaver, falling back to MemorySaver: ${error}`)
            checkpointer = new MemorySaver()
        }
    } else {
        checkpointer = new MemorySaver()
        logger.info(`[LangGraph] Using MemorySaver for chatflow ${chatflowId} (development mode)`)
    }

    checkpointerCache.set(cacheKey, checkpointer)
    return checkpointer
}

/**
 * Clear checkpointer cache (useful for testing or when chatflow is deleted)
 */
export async function clearCheckpointerCache(chatflowId?: string): Promise<void> {
    if (chatflowId) {
        const checkpointer = checkpointerCache.get(chatflowId)
        if (checkpointer && 'close' in checkpointer && typeof checkpointer.close === 'function') {
            try {
                await (checkpointer as any).close()
            } catch (err) {
                logger.debug(`[LangGraph] Error closing checkpointer for ${chatflowId}: ${err}`)
            }
        }
        checkpointerCache.delete(chatflowId)
        logger.info(`[LangGraph] Cleared checkpointer cache for ${chatflowId}`)
    } else {
        const closePromises: Promise<void>[] = []
        for (const [id, checkpointer] of checkpointerCache.entries()) {
            if ('close' in checkpointer && typeof checkpointer.close === 'function') {
                closePromises.push(
                    (checkpointer as any).close().catch((err: Error) => {
                        logger.debug(`[LangGraph] Error closing checkpointer for ${id}: ${err}`)
                    })
                )
            }
        }
        await Promise.all(closePromises)
        checkpointerCache.clear()
        logger.info(`[LangGraph] Cleared all checkpointer caches (${closePromises.length} closed)`)
    }
}

export { RedisSaver } from './RedisSaver'
