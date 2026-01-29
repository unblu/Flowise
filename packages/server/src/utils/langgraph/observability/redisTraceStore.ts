/**
 * Redis-based Trace Store for Queue Mode
 *
 * When running in queue mode (MODE=queue), completed traces are flushed
 * to Redis so both the server and worker processes can access them.
 *
 * Key structure:
 * - flowise:traces:session:{sessionId} - SessionTraces JSON
 * - flowise:traces:chatflow:{chatflowId} - Set of sessionIds
 */

import { Redis } from 'ioredis'
import {
    ExecutionTrace,
    SessionTraces,
    SessionSummary,
    toSessionSummary
} from './types'
import { getObservabilityConfig } from './config'
import logger from '../../../utils/logger'

// Key prefixes
const KEY_PREFIX = 'flowise:traces'
const SESSION_KEY = `${KEY_PREFIX}:session:`
const CHATFLOW_KEY = `${KEY_PREFIX}:chatflow:`

// Redis client singleton
let redisClient: Redis | null = null
let connectionError: Error | null = null

/**
 * Get or create Redis client for trace storage
 */
function getRedisClient(): Redis | null {
    if (redisClient) return redisClient
    if (connectionError) return null // Don't retry if we already failed

    try {
        const redisUrl = process.env.REDIS_URL
        const redisHost = process.env.REDIS_HOST || 'localhost'
        const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10)
        const redisUsername = process.env.REDIS_USERNAME
        const redisPassword = process.env.REDIS_PASSWORD

        if (redisUrl) {
            redisClient = new Redis(redisUrl, {
                maxRetriesPerRequest: 3,
                lazyConnect: true
            })
        } else {
            redisClient = new Redis({
                host: redisHost,
                port: redisPort,
                username: redisUsername,
                password: redisPassword,
                maxRetriesPerRequest: 3,
                lazyConnect: true
            })
        }

        redisClient.on('error', (err) => {
            logger.warn(`[Observability] Redis connection error: ${err.message}`)
            connectionError = err
        })

        redisClient.on('connect', () => {
            logger.info('[Observability] Connected to Redis for trace storage')
            connectionError = null
        })

        // Connect asynchronously
        redisClient.connect().catch((err) => {
            logger.warn(`[Observability] Failed to connect to Redis: ${err.message}`)
            connectionError = err
        })

        return redisClient
    } catch (err: any) {
        logger.warn(`[Observability] Failed to create Redis client: ${err.message}`)
        connectionError = err
        return null
    }
}

/**
 * Check if Redis store is available and connected
 */
export function isRedisAvailable(): boolean {
    const client = getRedisClient()
    return client !== null && client.status === 'ready'
}

/**
 * Close Redis connection (for cleanup)
 */
export async function closeRedisConnection(): Promise<void> {
    if (redisClient) {
        await redisClient.quit()
        redisClient = null
        connectionError = null
    }
}

// =============================================================================
// Main Write Function
// =============================================================================

/**
 * Flush a complete execution trace to Redis.
 * Called when execution completes (from completeTrace in traceStore.ts)
 */
export async function flushTraceToRedis(trace: ExecutionTrace): Promise<void> {
    const client = getRedisClient()
    if (!client) {
        logger.warn('[Observability] Redis client not available, trace will not be persisted')
        return
    }

    const config = getObservabilityConfig()
    const sessionId = trace.sessionId
    const chatflowId = trace.chatflowId

    try {
        const sessionKey = `${SESSION_KEY}${sessionId}`
        const existingSession = await client.get(sessionKey)

        let session: SessionTraces
        const now = trace.completedAt || new Date().toISOString()

        if (existingSession) {
            session = JSON.parse(existingSession)
            session.executions.push(trace)
            session.lastExecutionAt = now

            // Enforce per-session limit (FIFO)
            while (session.executions.length > config.maxTracesPerSession) {
                session.executions.shift()
            }
        } else {
            session = {
                sessionId,
                chatflowId,
                executions: [trace],
                firstExecutionAt: trace.startedAt,
                lastExecutionAt: now
            }

            // Add to chatflow's session set
            await client.sadd(`${CHATFLOW_KEY}${chatflowId}`, sessionId)
        }

        // Save session with TTL
        const ttlSeconds = Math.floor(config.sessionTtlMs / 1000)
        await client.setex(sessionKey, ttlSeconds, JSON.stringify(session))

        // Enforce global session limit
        await enforceGlobalLimits(client, config.maxSessions)

        logger.debug(`[Observability] Flushed trace ${trace.executionId} to Redis (${trace.steps.length} steps)`)
    } catch (err: any) {
        logger.warn(`[Observability] Failed to flush trace to Redis: ${err.message}`)
        throw err
    }
}

// =============================================================================
// Query Functions (Redis-based)
// =============================================================================

/**
 * Get session traces from Redis
 */
export async function getSessionTracesRedis(sessionId: string): Promise<SessionTraces | undefined> {
    const client = getRedisClient()
    if (!client) return undefined

    try {
        const data = await client.get(`${SESSION_KEY}${sessionId}`)
        return data ? JSON.parse(data) : undefined
    } catch (err: any) {
        logger.warn(`[Observability] Failed to get session traces from Redis: ${err.message}`)
        return undefined
    }
}

/**
 * Get all sessions for a chatflow from Redis
 */
export async function getChatflowSessionsRedis(chatflowId: string): Promise<SessionTraces[]> {
    const client = getRedisClient()
    if (!client) return []

    try {
        const sessionIds = await client.smembers(`${CHATFLOW_KEY}${chatflowId}`)
        if (!sessionIds.length) return []

        // Fetch all sessions in parallel
        const results = await Promise.all(
            sessionIds.map(async (sessionId) => {
                const data = await client.get(`${SESSION_KEY}${sessionId}`)
                if (data) {
                    return JSON.parse(data) as SessionTraces
                }
                // Session expired, clean up stale reference
                await client.srem(`${CHATFLOW_KEY}${chatflowId}`, sessionId)
                return null
            })
        )

        return results
            .filter((s): s is SessionTraces => s !== null)
            .sort((a, b) => new Date(b.lastExecutionAt).getTime() - new Date(a.lastExecutionAt).getTime())
    } catch (err: any) {
        logger.warn(`[Observability] Failed to get chatflow sessions from Redis: ${err.message}`)
        return []
    }
}

/**
 * Get session summaries for a chatflow from Redis
 */
export async function getChatflowSessionSummariesRedis(chatflowId: string): Promise<SessionSummary[]> {
    const sessions = await getChatflowSessionsRedis(chatflowId)
    return sessions.map(toSessionSummary)
}

/**
 * Get a specific execution trace from Redis
 */
export async function getExecutionTraceRedis(executionId: string): Promise<ExecutionTrace | undefined> {
    const client = getRedisClient()
    if (!client) return undefined

    try {
        // We need to search through all sessions to find this execution
        // This is less efficient but executionId lookups should be rare
        const sessionKeys = await client.keys(`${SESSION_KEY}*`)

        for (const key of sessionKeys) {
            const data = await client.get(key)
            if (data) {
                const session: SessionTraces = JSON.parse(data)
                const execution = session.executions.find((e) => e.executionId === executionId)
                if (execution) {
                    return execution
                }
            }
        }
        return undefined
    } catch (err: any) {
        logger.warn(`[Observability] Failed to get execution trace from Redis: ${err.message}`)
        return undefined
    }
}

// =============================================================================
// Cleanup Functions (Redis-based)
// =============================================================================

/**
 * Clear session traces from Redis
 */
export async function clearSessionTracesRedis(sessionId: string): Promise<void> {
    const client = getRedisClient()
    if (!client) return

    try {
        const sessionKey = `${SESSION_KEY}${sessionId}`
        const sessionData = await client.get(sessionKey)

        if (sessionData) {
            const session: SessionTraces = JSON.parse(sessionData)
            // Remove from chatflow set
            await client.srem(`${CHATFLOW_KEY}${session.chatflowId}`, sessionId)
        }

        // Remove session
        await client.del(sessionKey)
    } catch (err: any) {
        logger.warn(`[Observability] Failed to clear session traces from Redis: ${err.message}`)
    }
}

/**
 * Clear all traces for a chatflow from Redis
 */
export async function clearChatflowTracesRedis(chatflowId: string): Promise<void> {
    const client = getRedisClient()
    if (!client) return

    try {
        const sessionIds = await client.smembers(`${CHATFLOW_KEY}${chatflowId}`)
        for (const sessionId of sessionIds) {
            await client.del(`${SESSION_KEY}${sessionId}`)
        }
        await client.del(`${CHATFLOW_KEY}${chatflowId}`)
    } catch (err: any) {
        logger.warn(`[Observability] Failed to clear chatflow traces from Redis: ${err.message}`)
    }
}

/**
 * Get storage stats from Redis
 */
export async function getStorageStatsRedis(): Promise<{
    sessionCount: number
    totalExecutions: number
    totalSteps: number
    chatflowCount: number
}> {
    const client = getRedisClient()
    if (!client) {
        return { sessionCount: 0, totalExecutions: 0, totalSteps: 0, chatflowCount: 0 }
    }

    try {
        // Count chatflows
        const chatflowKeys = await client.keys(`${CHATFLOW_KEY}*`)
        const chatflowCount = chatflowKeys.length

        // Count sessions and executions
        const sessionKeys = await client.keys(`${SESSION_KEY}*`)
        let totalExecutions = 0
        let totalSteps = 0

        for (const key of sessionKeys) {
            const data = await client.get(key)
            if (data) {
                const session: SessionTraces = JSON.parse(data)
                totalExecutions += session.executions.length
                for (const exec of session.executions) {
                    totalSteps += exec.steps.length
                }
            }
        }

        return {
            sessionCount: sessionKeys.length,
            totalExecutions,
            totalSteps,
            chatflowCount
        }
    } catch (err: any) {
        logger.warn(`[Observability] Failed to get storage stats from Redis: ${err.message}`)
        return { sessionCount: 0, totalExecutions: 0, totalSteps: 0, chatflowCount: 0 }
    }
}

/**
 * Clear all traces from Redis (for testing)
 */
export async function clearAllTracesRedis(): Promise<void> {
    const client = getRedisClient()
    if (!client) return

    try {
        const keys = await client.keys(`${KEY_PREFIX}:*`)
        if (keys.length > 0) {
            await client.del(...keys)
        }
    } catch (err: any) {
        logger.warn(`[Observability] Failed to clear all traces from Redis: ${err.message}`)
    }
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Enforce global session limit
 */
async function enforceGlobalLimits(client: Redis, maxSessions: number): Promise<void> {
    try {
        const sessionKeys = await client.keys(`${SESSION_KEY}*`)
        if (sessionKeys.length <= maxSessions) return

        // Get all sessions with their last execution time
        const sessionsWithTime: Array<{ key: string; sessionId: string; chatflowId: string; lastExecutionAt: number }> = []

        for (const key of sessionKeys) {
            const data = await client.get(key)
            if (data) {
                const session: SessionTraces = JSON.parse(data)
                sessionsWithTime.push({
                    key,
                    sessionId: session.sessionId,
                    chatflowId: session.chatflowId,
                    lastExecutionAt: new Date(session.lastExecutionAt).getTime()
                })
            }
        }

        // Sort by oldest first
        sessionsWithTime.sort((a, b) => a.lastExecutionAt - b.lastExecutionAt)

        // Remove oldest sessions until we're under the limit
        const toRemove = sessionsWithTime.slice(0, sessionsWithTime.length - maxSessions)
        for (const { sessionId, chatflowId, key } of toRemove) {
            await client.del(key)
            await client.srem(`${CHATFLOW_KEY}${chatflowId}`, sessionId)
        }
    } catch (err: any) {
        logger.warn(`[Observability] Failed to enforce global limits: ${err.message}`)
    }
}
