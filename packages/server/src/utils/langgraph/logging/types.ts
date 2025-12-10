/**
 * LangGraph Logging Types
 *
 * TypeScript interfaces for structured logging events
 */

/**
 * Log categories that can be enabled/disabled independently
 */
export type LogCategory = 'graph' | 'state' | 'exec' | 'routing' | 'vars' | 'interrupt' | 'perf'

/**
 * Base structure for all log events
 */
export interface BaseLogEvent {
    /** ISO timestamp */
    ts: string
    /** Log category */
    cat: LogCategory
    /** Event type within the category */
    event: string
    /** Thread ID for correlation */
    threadId?: string
    /** Chatflow ID */
    chatflowId?: string
}

/**
 * Graph structure events
 */
export interface GraphStructureEvent {
    ts: string
    cat: 'graph'
    event: 'structure'
    threadId?: string
    chatflowId?: string
    data: {
        nodeCount: number
        edgeCount: number
        nodes: Array<{ id: string; type: string; name: string }>
        edges: Array<{ source: string; target: string; sourceHandle?: string }>
        conditionalNodes: string[]
        terminalNodes: string[]
    }
}

export interface GraphSubgraphEvent {
    ts: string
    cat: 'graph'
    event: 'subgraph'
    threadId?: string
    chatflowId?: string
    data: {
        parentFlowId: string
        subflowId: string
        subflowName: string
        executeFlowNodeId: string
        depth: number
    }
}

/**
 * State snapshot events
 */
export interface StateSnapshotEvent {
    ts: string
    cat: 'state'
    event: 'snapshot'
    threadId?: string
    chatflowId?: string
    nodeId?: string
    data: {
        label: string
        messagesCount: number
        stateKeys: string[]
        nodeOutputsKeys: string[]
        userInput?: string
        output?: any
        state?: Record<string, any>
    }
}

export interface StateChangeEvent {
    ts: string
    cat: 'state'
    event: 'change'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        changedKeys: string[]
        newMessagesCount: number
        outputPreview?: string
    }
}

/**
 * Execution trace events
 */
export interface ExecNodeStartEvent {
    ts: string
    cat: 'exec'
    event: 'node_start'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        nodeName: string
        nodeLabel?: string
        inputKeys: string[]
        messagesCount: number
        step?: number
        totalSteps?: number
    }
}

export interface ExecNodeCompleteEvent {
    ts: string
    cat: 'exec'
    event: 'node_complete'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        nodeName: string
        durationMs: number
        outputKeys: string[]
        outputPreview?: string
        success: boolean
    }
}

export interface ExecNodeErrorEvent {
    ts: string
    cat: 'exec'
    event: 'node_error'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        nodeName: string
        error: string
        stack?: string
        durationMs?: number
    }
}

export interface ExecFlowStartEvent {
    ts: string
    cat: 'exec'
    event: 'flow_start'
    threadId?: string
    chatflowId?: string
    data: {
        question: string
        isResume: boolean
        streaming: boolean
    }
}

export interface ExecFlowCompleteEvent {
    ts: string
    cat: 'exec'
    event: 'flow_complete'
    threadId?: string
    chatflowId?: string
    data: {
        totalDurationMs: number
        nodesExecuted: number
        success: boolean
        outputPreview?: string
    }
}

/**
 * Routing decision events
 */
export interface RoutingConditionEvent {
    ts: string
    cat: 'routing'
    event: 'condition_evaluated'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        conditions: Array<{ type: string; isFulfilled: boolean }>
        matchedIndex: number
        matchedType: string
        nextNodeId: string
    }
}

export interface RoutingLoopEvent {
    ts: string
    cat: 'routing'
    event: 'loop_iteration'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        currentIteration: number
        maxIterations: number
        continueLoop: boolean
        targetNodeId?: string
    }
}

/**
 * Variable resolution events
 */
export interface VarsResolveEvent {
    ts: string
    cat: 'vars'
    event: 'resolve'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        variable: string
        sourceNodeId: string
        path?: string
        resolvedPreview: string
        inputField: string
    }
}

export interface VarsUnresolvedEvent {
    ts: string
    cat: 'vars'
    event: 'unresolved'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        variable: string
        reason: string
        availableNodes: string[]
    }
}

/**
 * Interrupt/Resume events
 */
export interface InterruptEvent {
    ts: string
    cat: 'interrupt'
    event: 'interrupted'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        description?: string
        enableFeedback: boolean
    }
}

export interface InterruptResumeEvent {
    ts: string
    cat: 'interrupt'
    event: 'resumed'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        humanInputType: 'proceed' | 'reject'
        hasFeedback: boolean
        feedbackPreview?: string
    }
}

export interface InterruptCheckpointEvent {
    ts: string
    cat: 'interrupt'
    event: 'checkpoint'
    threadId?: string
    chatflowId?: string
    data: {
        action: 'save' | 'restore'
        checkpointId?: string
        hasState: boolean
        hasPendingWrites: boolean
    }
}

/**
 * Performance events
 */
export interface PerfNodeEvent {
    ts: string
    cat: 'perf'
    event: 'node_timing'
    threadId?: string
    chatflowId?: string
    nodeId: string
    data: {
        nodeType: string
        durationMs: number
        category: 'fast' | 'normal' | 'slow' | 'very_slow'
    }
}

export interface PerfFlowSummaryEvent {
    ts: string
    cat: 'perf'
    event: 'flow_summary'
    threadId?: string
    chatflowId?: string
    data: {
        totalDurationMs: number
        nodeTimings: Array<{ nodeId: string; nodeType: string; durationMs: number }>
        slowestNode: { nodeId: string; durationMs: number }
        averageNodeMs: number
    }
}

/**
 * Union type for all log events
 */
export type LogEvent =
    | GraphStructureEvent
    | GraphSubgraphEvent
    | StateSnapshotEvent
    | StateChangeEvent
    | ExecNodeStartEvent
    | ExecNodeCompleteEvent
    | ExecNodeErrorEvent
    | ExecFlowStartEvent
    | ExecFlowCompleteEvent
    | RoutingConditionEvent
    | RoutingLoopEvent
    | VarsResolveEvent
    | VarsUnresolvedEvent
    | InterruptEvent
    | InterruptResumeEvent
    | InterruptCheckpointEvent
    | PerfNodeEvent
    | PerfFlowSummaryEvent

/**
 * Context passed to logging functions for correlation
 */
export interface LogContext {
    threadId?: string
    chatflowId?: string
    chatId?: string
    sessionId?: string
}
