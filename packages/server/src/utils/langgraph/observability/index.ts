/**
 * LangGraph Observability Module
 *
 * Provides in-memory tracing for LangGraph workflow executions.
 * Enable via LANGGRAPH_OBSERVABILITY=true environment variable.
 *
 * @example
 * ```typescript
 * import { isObservabilityEnabled, startTrace, addTraceStep, completeTrace } from './observability'
 *
 * if (isObservabilityEnabled()) {
 *     startTrace(executionId, chatId, sessionId, threadId, chatflowId, isResume, userInput)
 *     // ... during execution ...
 *     addTraceStep(executionId, { nodeId, nodeLabel, status, output, stateBefore, stateAfter })
 *     // ... when done ...
 *     completeTrace(executionId, status, output, finalState)
 * }
 * ```
 */

// Types
export type {
    NodeMetadata,
    TraceStep,
    TraceStatus,
    ExecutionTrace,
    SessionTraces,
    SessionSummary,
    ObservabilityConfig,
    PartialTraceStep
} from './types'

// Configuration
export {
    getObservabilityConfig,
    isObservabilityEnabled,
    resetObservabilityConfig,
    getConfigDescription
} from './config'

// Trace Store - Lifecycle
export {
    startTrace,
    addTraceStep,
    updateTraceStep,
    completeTrace
} from './traceStore'

// Trace Store - Queries
export {
    getSessionTraces,
    getChatflowSessions,
    getChatflowSessionSummaries,
    getExecutionTrace
} from './traceStore'

// Trace Store - Cleanup
export {
    clearSessionTraces,
    clearChatflowTraces,
    cleanup,
    startPeriodicCleanup,
    stopPeriodicCleanup,
    getStorageStats,
    clearAllTraces
} from './traceStore'

// Node Tracer - Execution tracing for individual nodes
export {
    NodeTracer,
    createNodeTracer,
    extractNodeMetadata
} from './nodeTracer'
