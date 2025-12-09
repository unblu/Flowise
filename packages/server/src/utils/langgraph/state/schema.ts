import { BaseMessage } from '@langchain/core/messages'

/**
 * Execution node data for tracking executed nodes in the flow
 */
export interface ExecutionNode {
    nodeId: string
    nodeLabel: string
    executionNodeId: string
    data: {
        input?: any
        output?: any
        state?: Record<string, any>
        chatHistory?: BaseMessage[]
        usedTools?: any[]
        sourceDocuments?: any[]
        artifacts?: any[]
    }
    previousNodeIds: string[]
    status: 'INPROGRESS' | 'FINISHED' | 'ERROR' | 'STOPPED'
    timestamp: string
}

/**
 * Human input action for pause/resume functionality
 */
export interface HumanInputAction {
    nodeId: string
    nodeLabel: string
    question: string
    buttons?: Array<{ label: string; value: string }>
    description?: string
}

/**
 * State schema for LangGraph AgentFlow execution
 *
 * In LangGraph 1.x, state is defined as a plain TypeScript interface
 * with optional reducer functions specified separately
 */
export interface AgentFlowState {
    /**
     * Current input to the flow (question, user message)
     */
    input: string

    /**
     * Final output from the flow
     */
    output: any

    /**
     * Persistent flow state (accessible via {{$vars.key}})
     * Merged with new values, preserving existing keys
     */
    state: Record<string, any>

    /**
     * Chat history accumulated during execution
     * Appends new messages to the array
     */
    chatHistory: BaseMessage[]

    /**
     * Form data from start node
     */
    form: Record<string, any>

    /**
     * Loop counters for each loop node (nodeId -> count)
     */
    loopCounters: Record<string, number>

    /**
     * Iteration context for iteration nodes
     */
    iterationContext: { item: any; index: number; total: number } | null

    /**
     * Indicates if execution is waiting for human input
     */
    humanInputPending: boolean

    /**
     * Human input action metadata for UI
     */
    humanInputAction: HumanInputAction | null

    /**
     * Execution trace: all executed nodes with their data
     * Appends new execution nodes to the array
     */
    executionTrace: ExecutionNode[]

    /**
     * Session ID for this execution
     */
    sessionId: string

    /**
     * Chat ID for this conversation
     */
    chatId: string

    /**
     * Execution ID for tracking
     */
    executionId: string

    /**
     * Current node being executed (for routing)
     */
    currentNodeId: string | null

    /**
     * Target node for loop jumps
     */
    loopTargetNodeId: string | null

    /**
     * Result code for finish node (HAND_OFF, SOLVED, ABORTED)
     */
    resultCode: string | null

    /**
     * Error information if execution failed
     */
    error: { message: string; nodeId: string; stack?: string } | null

    /**
     * Past chat history loaded from database (not modified during execution)
     */
    pastChatHistory: BaseMessage[]

    /**
     * Override config from API request
     */
    overrideConfig: Record<string, any>
}

/**
 * State channel reducers for LangGraph 1.x
 * These functions define how state updates are merged
 */
export const agentFlowStateChannels = {
    input: {
        value: (prev?: string, next?: string) => next ?? prev ?? '',
        default: () => ''
    },
    output: {
        value: (prev?: any, next?: any) => next !== undefined ? next : prev ?? null,
        default: () => null
    },
    state: {
        value: (prev?: Record<string, any>, next?: Record<string, any>) => ({ ...(prev ?? {}), ...(next ?? {}) }),
        default: () => ({})
    },
    chatHistory: {
        value: (prev?: BaseMessage[], next?: BaseMessage[]) => [...(prev ?? []), ...(next ?? [])],
        default: () => []
    },
    form: {
        value: (prev?: Record<string, any>, next?: Record<string, any>) => ({ ...(prev ?? {}), ...(next ?? {}) }),
        default: () => ({})
    },
    loopCounters: {
        value: (prev?: Record<string, number>, next?: Record<string, number>) => ({ ...(prev ?? {}), ...(next ?? {}) }),
        default: () => ({})
    },
    iterationContext: {
        value: (prev?: { item: any; index: number; total: number } | null, next?: { item: any; index: number; total: number } | null) =>
            next !== undefined ? next : prev ?? null,
        default: () => null
    },
    humanInputPending: {
        value: (prev?: boolean, next?: boolean) => next !== undefined ? next : prev ?? false,
        default: () => false
    },
    humanInputAction: {
        value: (prev?: HumanInputAction | null, next?: HumanInputAction | null) => next !== undefined ? next : prev ?? null,
        default: () => null
    },
    executionTrace: {
        value: (prev?: ExecutionNode[], next?: ExecutionNode[]) => [...(prev ?? []), ...(next ?? [])],
        default: () => []
    },
    sessionId: {
        value: (prev?: string, next?: string) => next ?? prev ?? '',
        default: () => ''
    },
    chatId: {
        value: (prev?: string, next?: string) => next ?? prev ?? '',
        default: () => ''
    },
    executionId: {
        value: (prev?: string, next?: string) => next ?? prev ?? '',
        default: () => ''
    },
    currentNodeId: {
        value: (prev?: string | null, next?: string | null) => next !== undefined ? next : prev ?? null,
        default: () => null
    },
    loopTargetNodeId: {
        value: (prev?: string | null, next?: string | null) => next !== undefined ? next : prev ?? null,
        default: () => null
    },
    resultCode: {
        value: (prev?: string | null, next?: string | null) => next !== undefined ? next : prev ?? null,
        default: () => null
    },
    error: {
        value: (
            prev?: { message: string; nodeId: string; stack?: string } | null,
            next?: { message: string; nodeId: string; stack?: string } | null
        ) => (next !== undefined ? next : prev ?? null),
        default: () => null
    },
    pastChatHistory: {
        value: (prev?: BaseMessage[], next?: BaseMessage[]) => next ?? prev ?? [],
        default: () => []
    },
    overrideConfig: {
        value: (prev?: Record<string, any>, next?: Record<string, any>) => ({ ...(prev ?? {}), ...(next ?? {}) }),
        default: () => ({})
    }
}
