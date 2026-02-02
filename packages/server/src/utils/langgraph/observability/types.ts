/**
 * LangGraph Observability Types
 *
 * Defines the data structures for tracing LangGraph workflow executions.
 * Used for runtime debugging and visualization of execution flow.
 */

import { ExecutionState } from '../../../Interface'

/**
 * Generic node metadata extracted from node output.
 * Different node types may include different fields.
 * Known fields are extracted automatically from the node's output.
 *
 * Common fields that may be present:
 * - timeMetadata: { start, end, delta } - Node timing information
 * - usageMetadata: { input_tokens, output_tokens, total_tokens } - LLM token usage
 * - model: string - The model used (for LLM nodes)
 * - calledTools: array - Tools that were invoked
 * - httpRequest: { method, url, statusCode } - HTTP request details
 * - loopInfo: { iteration, total } - Loop iteration details
 */
export type NodeMetadata = Record<string, any>

/**
 * Represents a single step in a trace execution.
 * Each step corresponds to one node execution in the graph.
 */
export interface TraceStep {
    /** Unique identifier for this step within the execution */
    stepId: string
    /** The node ID (may include subgraph prefixes like "subgraph1$nodeId") */
    nodeId: string
    /** Human-readable label for the node */
    nodeLabel: string
    /** Type of the node (e.g., "llmNode", "conditionNode") */
    nodeType?: string
    /** Current execution state of this step */
    status: ExecutionState
    /** ISO timestamp when this step started */
    startedAt: string
    /** ISO timestamp when this step completed */
    completedAt?: string
    /** Duration of this step in milliseconds (from stream timing) */
    durationMs?: number
    /** Input data passed to this node */
    input?: Record<string, any>
    /** Output data produced by this node */
    output?: Record<string, any>
    /** Global state snapshot BEFORE this node executed */
    stateBefore?: Record<string, any>
    /** Global state snapshot AFTER this node executed */
    stateAfter?: Record<string, any>
    /** Error message if the step failed */
    error?: string
    /** Subgraph metadata if this node is part of a subgraph */
    subgraph?: {
        isSubgraphNode: boolean
        parentExecuteFlowNodeId?: string
        subgraphFlowId?: string
        subgraphDepth?: number
    }
    /** IDs of nodes that executed before this one (direct predecessors) */
    previousNodeIds: string[]

    /**
     * Generic node-specific metadata extracted from the node output.
     * Contains timing, usage, and other node-type-specific information.
     * Fields are extracted dynamically based on what's present in the output.
     */
    metadata?: NodeMetadata
}

/**
 * Status of an execution trace
 */
export type TraceStatus = ExecutionState | 'INTERRUPTED'

/**
 * Represents a complete execution trace for one workflow run.
 * Contains all steps from start to finish.
 */
export interface ExecutionTrace {
    /** Unique identifier for this execution */
    executionId: string
    /** Chat ID associated with this execution */
    chatId: string
    /** Session ID for grouping related executions */
    sessionId: string
    /** Thread ID used for state persistence */
    threadId: string
    /** The chatflow/agentflow being executed */
    chatflowId: string
    /** Human-readable name of the chatflow */
    chatflowName?: string
    /** ISO timestamp when execution started */
    startedAt: string
    /** ISO timestamp when execution completed */
    completedAt?: string
    /** Total duration of the execution in milliseconds */
    totalDurationMs?: number
    /** Final status of the execution */
    status: TraceStatus
    /** User's input message that triggered this execution */
    userInput?: string
    /** Final output of the execution */
    output?: any
    /** All steps executed in this trace */
    steps: TraceStep[]
    /** Whether this execution is a resume from an interrupt */
    isResume: boolean
    /** Initial state at the start of execution */
    initialState?: Record<string, any>
    /** Final state at the end of execution */
    finalState?: Record<string, any>
}

/**
 * Container for all traces belonging to a single session.
 * A session groups multiple executions of the same workflow
 * (e.g., a conversation with multiple turns).
 */
export interface SessionTraces {
    /** Session identifier */
    sessionId: string
    /** The chatflow ID these traces belong to */
    chatflowId: string
    /** All execution traces in this session */
    executions: ExecutionTrace[]
    /** ISO timestamp of the first execution in this session */
    firstExecutionAt: string
    /** ISO timestamp of the most recent execution in this session */
    lastExecutionAt: string
}

/**
 * Summary of a session for listing purposes (without full trace data)
 */
export interface SessionSummary {
    sessionId: string
    chatflowId: string
    executionCount: number
    firstExecutionAt: string
    lastExecutionAt: string
    /** Status of the most recent execution */
    lastStatus: TraceStatus
}

/**
 * Configuration for the observability system
 */
export interface ObservabilityConfig {
    /** Whether observability is enabled */
    enabled: boolean
    /** Maximum number of traces to keep per session */
    maxTracesPerSession: number
    /** Maximum number of sessions to keep in memory */
    maxSessions: number
    /** Time-to-live for sessions in milliseconds */
    sessionTtlMs: number
}

/**
 * Partial TraceStep for incremental updates
 */
export type PartialTraceStep = Partial<TraceStep> & { nodeId: string }

/**
 * Convert a SessionTraces to a SessionSummary
 */
export function toSessionSummary(session: SessionTraces): SessionSummary {
    const lastExecution = session.executions[session.executions.length - 1]
    return {
        sessionId: session.sessionId,
        chatflowId: session.chatflowId,
        executionCount: session.executions.length,
        firstExecutionAt: session.firstExecutionAt,
        lastExecutionAt: session.lastExecutionAt,
        lastStatus: lastExecution?.status || 'FINISHED'
    }
}
