import { AnalyticHandler, IFileUpload, IHumanInput, IMessage, IServerSideEventStreamer } from 'flowise-components'
import { IAgentflowExecutedData } from '../../../Interface'

/**
 * Options for executing a native LangGraph flow
 */
export interface ExecuteNativeFlowOptions {
    question: string
    chatId?: string
    sessionId?: string
    overrideConfig?: Record<string, any>
    threadId?: string
    sseStreamer?: IServerSideEventStreamer
    streaming?: boolean
    humanInput?: IHumanInput
    /** Abort controller for cancellation */
    abortController?: AbortController
    /** File uploads from the request */
    uploads?: IFileUpload[]
    /** Past chat history from database - uses {content, role} format for LLM compatibility */
    pastChatHistory?: Array<{ content: string; role: string }>
    /** Prepended chat history from request */
    prependedChatHistory?: IMessage[]
    /** Base URL for file storage */
    baseURL?: string
    /** Organization ID for multi-tenancy */
    orgId?: string
    /** Workspace ID for multi-tenancy */
    workspaceId?: string
    /** Analytic handlers for telemetry */
    analyticHandlers?: AnalyticHandler
}

/**
 * Map of nodeId to node metadata for UI streaming
 */
export interface NodeMetadata {
    label: string
    name: string
    previousNodeIds: string[]
}

export interface NodeMetadataMap {
    [nodeId: string]: NodeMetadata
}

/**
 * Metadata for a subgraph (ExecuteFlow)
 * Contains information about the subgraph and its node metadata
 */
export interface SubgraphMetadata {
    /** The ExecuteFlow node ID in the parent flow */
    executeFlowNodeId: string
    /** The chatflowId of the subgraph */
    subgraphFlowId: string
    /** The display name of the subgraph flow */
    subgraphFlowName: string
    /** Node metadata for nodes within this subgraph */
    nodeMetadataMap: NodeMetadataMap
    /**
     * The chatflowId of the flow where this ExecuteFlow node exists.
     * This is needed to distinguish between ExecuteFlow nodes with the same ID
     * at different nesting levels.
     */
    sourceFlowId: string
}

/**
 * Result of native LangGraph execution
 */
export interface NativeFlowExecutionResult {
    output: any
    executionId: string
    sessionId: string
    chatId: string
    /** The thread ID used for this execution - needed for resume */
    threadId: string
    messages: any[]
    state: Record<string, any>
    /** If true, the execution was interrupted and waiting for human input */
    isInterrupted?: boolean
    /** The interrupt payload containing info for the UI */
    interruptPayload?: any
    /** Action for the UI to display (buttons, feedback form, etc.) */
    humanInputAction?: any
    /** Executed data for each node (input, output, state) */
    executedData?: IAgentflowExecutedData[]
}

/**
 * Human input action structure for UI
 */
export interface HumanInputAction {
    id: string
    /** Maps button keys to their display values. Can be approve/reject or quickReply_N keys */
    mapping: Record<string, string>
    elements: Array<{
        /** Button type: agentflowv2-approve-button, agentflowv2-reject-button, or agentflowv2-quickreply-button */
        type: string
        label: string
    }>
    data: {
        nodeId: string
        nodeLabel: string
        description: string
        enableFeedback: boolean
        threadId: string
    }
}
