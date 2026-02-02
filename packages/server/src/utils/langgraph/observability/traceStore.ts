/**
 * LangGraph Trace Store
 *
 * Facade that automatically chooses the right storage backend:
 * - Queue mode (MODE=queue): Buffers locally during execution, flushes to Redis on complete
 * - Normal mode: Uses in-memory storage (synchronous)
 *
 * Both backends only operate when observability is enabled.
 */

import { v4 as uuidv4 } from 'uuid'
import {
    ExecutionTrace,
    SessionTraces,
    SessionSummary,
    TraceStep,
    TraceStatus,
    PartialTraceStep,
    toSessionSummary
} from './types'
import { getObservabilityConfig, isObservabilityEnabled } from './config'
import { ExecutionState } from '../../../Interface'
import logger from '../../../utils/logger'

// Import Redis store functions (only for reading and final write)
import {
    flushTraceToRedis,
    getSessionTracesRedis,
    getChatflowSessionsRedis,
    getChatflowSessionSummariesRedis,
    getExecutionTraceRedis,
    clearSessionTracesRedis,
    clearChatflowTracesRedis,
    getStorageStatsRedis,
    clearAllTracesRedis,
    closeRedisConnection
} from './redisTraceStore'

// =============================================================================
// Mode Detection
// =============================================================================

/**
 * Check if we're running in queue mode
 */
function isQueueMode(): boolean {
    return process.env.MODE === 'queue'
}

/**
 * Log storage mode once on first use
 */
let storageModeLogged = false
function logStorageMode(): void {
    if (storageModeLogged) return
    storageModeLogged = true

    if (isQueueMode()) {
        logger.info('[Observability] Using Redis storage for traces (queue mode, buffered)')
    } else {
        logger.info('[Observability] Using in-memory storage for traces')
    }
}

// =============================================================================
// In-Memory Storage (for non-queue mode)
// =============================================================================

/** Map of sessionId -> SessionTraces */
const sessionTraces: Map<string, SessionTraces> = new Map()

/** Map of chatflowId -> Set of sessionIds (for quick lookup) */
const chatflowSessions: Map<string, Set<string>> = new Map()

/** Map of executionId -> sessionId (for quick lookup during updates) */
const executionToSession: Map<string, string> = new Map()

/** Cleanup interval handle */
let cleanupInterval: NodeJS.Timeout | null = null

// =============================================================================
// Local Buffer for Queue Mode
// =============================================================================

/**
 * Buffer for collecting trace data during execution in queue mode.
 * Uses ExecutionTrace with status='RUNNING' until completion.
 */
const traceBuffer: Map<string, ExecutionTrace> = new Map()

/**
 * Get a trace for in-place updates (used by addTraceStep and updateTraceStep).
 * Returns the buffered trace in queue mode, or finds the trace in memory otherwise.
 */
function getTraceForUpdate(executionId: string): ExecutionTrace | undefined {
    if (isQueueMode()) {
        const trace = traceBuffer.get(executionId)
        if (!trace) {
            logger.warn(`[Observability] No buffered trace found for execution ${executionId}`)
        }
        return trace
    }

    const sessionId = executionToSession.get(executionId)
    if (!sessionId) return undefined

    const session = sessionTraces.get(sessionId)
    if (!session) return undefined

    return session.executions.find((e) => e.executionId === executionId)
}

// =============================================================================
// Trace Lifecycle Functions
// =============================================================================

/**
 * Start a new execution trace.
 * Call this at the beginning of workflow execution.
 * In queue mode: Buffers locally (no Redis write yet)
 * In normal mode: Stores in memory immediately
 */
export function startTrace(
    executionId: string,
    chatId: string,
    sessionId: string,
    threadId: string,
    chatflowId: string,
    isResume: boolean,
    userInput?: string,
    chatflowName?: string,
    initialState?: Record<string, any>
): void {
    if (!isObservabilityEnabled()) return

    logStorageMode()

    const now = new Date().toISOString()

    const trace: ExecutionTrace = {
        executionId,
        chatId,
        sessionId,
        threadId,
        chatflowId,
        chatflowName,
        startedAt: now,
        status: 'RUNNING' as ExecutionState,
        userInput,
        steps: [],
        isResume,
        initialState
    }

    if (isQueueMode()) {
        traceBuffer.set(executionId, trace)
        return
    }

    let session = sessionTraces.get(sessionId)
    if (!session) {
        session = {
            sessionId,
            chatflowId,
            executions: [],
            firstExecutionAt: now,
            lastExecutionAt: now
        }
        sessionTraces.set(sessionId, session)

        let sessions = chatflowSessions.get(chatflowId)
        if (!sessions) {
            sessions = new Set()
            chatflowSessions.set(chatflowId, sessions)
        }
        sessions.add(sessionId)
    }

    session.executions.push(trace)
    session.lastExecutionAt = now
    executionToSession.set(executionId, sessionId)

    const config = getObservabilityConfig()
    while (session.executions.length > config.maxTracesPerSession) {
        const removed = session.executions.shift()
        if (removed) {
            executionToSession.delete(removed.executionId)
        }
    }

    cleanup()
}

/**
 * Add a new trace step to an execution.
 * Call this when a node finishes execution.
 */
export function addTraceStep(executionId: string, step: PartialTraceStep): void {
    if (!isObservabilityEnabled()) return

    const trace = getTraceForUpdate(executionId)
    if (!trace) return

    const now = new Date().toISOString()
    trace.steps.push({
        stepId: uuidv4(),
        nodeId: step.nodeId,
        nodeLabel: step.nodeLabel || step.nodeId,
        nodeType: step.nodeType,
        status: step.status || ('RUNNING' as ExecutionState),
        startedAt: step.startedAt || now,
        completedAt: step.completedAt,
        durationMs: step.durationMs,
        input: step.input,
        output: step.output,
        stateBefore: step.stateBefore,
        stateAfter: step.stateAfter,
        error: step.error,
        subgraph: step.subgraph,
        previousNodeIds: step.previousNodeIds || [],
        metadata: step.metadata
    })
}

/**
 * Update an existing trace step.
 * Call this to update timing or add output after node completion.
 */
export function updateTraceStep(executionId: string, nodeId: string, updates: Partial<TraceStep>): void {
    if (!isObservabilityEnabled()) return

    const trace = getTraceForUpdate(executionId)
    if (!trace) return

    // Find most recent step with matching nodeId
    const step = [...trace.steps].reverse().find((s) => s.nodeId === nodeId)
    if (!step) return

    Object.assign(step, updates)

    // Calculate duration if we have both timestamps but no duration
    if (step.startedAt && step.completedAt && !step.durationMs) {
        step.durationMs = new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime()
    }
}

/**
 * Complete an execution trace.
 * Call this when workflow execution finishes (success, error, or interrupt).
 * In queue mode: Flushes the buffered trace to Redis
 * In normal mode: Updates the in-memory trace
 */
export function completeTrace(
    executionId: string,
    status: TraceStatus,
    output?: any,
    finalState?: Record<string, any>
): void {
    if (!isObservabilityEnabled()) return

    const now = new Date().toISOString()

    if (isQueueMode()) {
        const trace = traceBuffer.get(executionId)
        if (!trace) {
            logger.warn(`[Observability] No buffered trace found for execution ${executionId}`)
            return
        }

        // Finalize trace and flush to Redis
        trace.completedAt = now
        trace.status = status
        trace.output = output
        trace.finalState = finalState
        trace.totalDurationMs = new Date(now).getTime() - new Date(trace.startedAt).getTime()

        flushTraceToRedis(trace).catch((err) =>
            logger.warn(`[Observability] Failed to flush trace to Redis: ${err.message}`)
        )
        traceBuffer.delete(executionId)
        return
    }

    const trace = getTraceForUpdate(executionId)
    if (!trace) return

    trace.completedAt = now
    trace.status = status
    trace.output = output
    trace.finalState = finalState
    trace.totalDurationMs = new Date(now).getTime() - new Date(trace.startedAt).getTime()
}

// =============================================================================
// Query Functions
// =============================================================================

/**
 * Get all traces for a session.
 */
export async function getSessionTraces(sessionId: string): Promise<SessionTraces | undefined> {
    if (isQueueMode()) {
        return getSessionTracesRedis(sessionId)
    }
    return sessionTraces.get(sessionId)
}

/**
 * Get all sessions for a chatflow.
 */
export async function getChatflowSessions(chatflowId: string): Promise<SessionTraces[]> {
    if (isQueueMode()) {
        return getChatflowSessionsRedis(chatflowId)
    }

    const sessionIds = chatflowSessions.get(chatflowId)
    if (!sessionIds) return []

    const sessions = [...sessionIds]
        .map((id) => sessionTraces.get(id))
        .filter((s): s is SessionTraces => s !== undefined)

    return sessions.sort(
        (a, b) => new Date(b.lastExecutionAt).getTime() - new Date(a.lastExecutionAt).getTime()
    )
}

/**
 * Get session summaries for a chatflow (lightweight for listing).
 */
export async function getChatflowSessionSummaries(chatflowId: string): Promise<SessionSummary[]> {
    if (isQueueMode()) {
        return getChatflowSessionSummariesRedis(chatflowId)
    }

    const sessions = await getChatflowSessions(chatflowId)
    return sessions.map(toSessionSummary)
}

/**
 * Get a specific execution trace.
 */
export async function getExecutionTrace(executionId: string): Promise<ExecutionTrace | undefined> {
    if (isQueueMode()) {
        return getExecutionTraceRedis(executionId)
    }

    const sessionId = executionToSession.get(executionId)
    if (!sessionId) return undefined

    const session = sessionTraces.get(sessionId)
    if (!session) return undefined

    return session.executions.find((e) => e.executionId === executionId)
}

// =============================================================================
// Cleanup Functions
// =============================================================================

/**
 * Clear all traces for a session.
 */
export async function clearSessionTraces(sessionId: string): Promise<void> {
    if (isQueueMode()) {
        return clearSessionTracesRedis(sessionId)
    }

    // In-memory implementation
    const session = sessionTraces.get(sessionId)
    if (!session) return

    for (const trace of session.executions) {
        executionToSession.delete(trace.executionId)
    }

    const chatflowSessionSet = chatflowSessions.get(session.chatflowId)
    if (chatflowSessionSet) {
        chatflowSessionSet.delete(sessionId)
        if (chatflowSessionSet.size === 0) {
            chatflowSessions.delete(session.chatflowId)
        }
    }

    sessionTraces.delete(sessionId)
}

/**
 * Clear all traces for a chatflow.
 */
export async function clearChatflowTraces(chatflowId: string): Promise<void> {
    if (isQueueMode()) {
        return clearChatflowTracesRedis(chatflowId)
    }

    // In-memory implementation
    const sessionIds = chatflowSessions.get(chatflowId)
    if (!sessionIds) return

    for (const sessionId of [...sessionIds]) {
        await clearSessionTraces(sessionId)
    }
}

/**
 * Cleanup expired sessions and enforce global limits.
 * Called automatically after adding traces.
 */
export function cleanup(): void {
    if (isQueueMode()) {
        // Redis handles TTL automatically
        return
    }

    // In-memory implementation
    const config = getObservabilityConfig()
    const now = Date.now()

    for (const [sessionId, session] of sessionTraces) {
        const lastActivity = new Date(session.lastExecutionAt).getTime()
        if (now - lastActivity > config.sessionTtlMs) {
            clearSessionTraces(sessionId)
        }
    }

    if (sessionTraces.size > config.maxSessions) {
        const sortedSessions = [...sessionTraces.entries()].sort(
            ([, a], [, b]) => new Date(a.lastExecutionAt).getTime() - new Date(b.lastExecutionAt).getTime()
        )

        const toRemove = sortedSessions.slice(0, sessionTraces.size - config.maxSessions)
        for (const [sessionId] of toRemove) {
            clearSessionTraces(sessionId)
        }
    }
}

/**
 * Start periodic cleanup (call on server startup).
 */
export function startPeriodicCleanup(intervalMs: number = 300000): void {
    if (isQueueMode()) {
        // Redis handles TTL automatically
        return
    }

    if (cleanupInterval) {
        clearInterval(cleanupInterval)
    }
    cleanupInterval = setInterval(cleanup, intervalMs)
}

/**
 * Stop periodic cleanup (call on server shutdown).
 */
export function stopPeriodicCleanup(): void {
    if (cleanupInterval) {
        clearInterval(cleanupInterval)
        cleanupInterval = null
    }

    // Also close Redis connection if in queue mode
    if (isQueueMode()) {
        closeRedisConnection().catch(() => {})
    }
}

/**
 * Get current storage statistics (for debugging/monitoring).
 */
export async function getStorageStats(): Promise<{
    sessionCount: number
    totalExecutions: number
    totalSteps: number
    chatflowCount: number
    bufferedExecutions?: number
}> {
    if (isQueueMode()) {
        const redisStats = await getStorageStatsRedis()
        return {
            ...redisStats,
            bufferedExecutions: traceBuffer.size
        }
    }

    // In-memory implementation
    let totalExecutions = 0
    let totalSteps = 0

    for (const session of sessionTraces.values()) {
        totalExecutions += session.executions.length
        for (const execution of session.executions) {
            totalSteps += execution.steps.length
        }
    }

    return {
        sessionCount: sessionTraces.size,
        totalExecutions,
        totalSteps,
        chatflowCount: chatflowSessions.size
    }
}

/**
 * Clear all traces (for testing).
 */
export async function clearAllTraces(): Promise<void> {
    // Clear local buffer
    traceBuffer.clear()

    if (isQueueMode()) {
        return clearAllTracesRedis()
    }

    sessionTraces.clear()
    chatflowSessions.clear()
    executionToSession.clear()
}
