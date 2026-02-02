/**
 * NodeTracer - Handles tracing of node executions for observability
 *
 * This class is responsible for collecting execution traces during LangGraph
 * workflow execution. It's separate from NodeStatusStreamer to maintain
 * clear separation of concerns:
 * - NodeStatusStreamer: UI streaming via SSE
 * - NodeTracer: Observability and debugging traces
 *
 * The tracer collects:
 * - Node execution timing
 * - Input/output data
 * - State snapshots (before/after)
 * - Subgraph context
 * - Node-specific metadata (token usage, tool calls, etc.)
 */

import { ExecutionState } from '../../../Interface'
import { NodeMetadataMap, SubgraphMetadata } from '../execution/types'
import { parseNodeId, getParentExecuteFlowNodeId, stripPrefixes, NODE_ID_SEPARATOR } from '../flattening'
import { isObservabilityEnabled, addTraceStep } from './index'
import { NodeMetadata } from './types'

/**
 * List of known metadata fields to extract from node output.
 * These are fields that contain useful information for observability
 * but shouldn't clutter the main output view.
 * Includes both camelCase and snake_case variations.
 */
const KNOWN_METADATA_FIELDS = [
    // Timing
    'timeMetadata',       // { start, end, delta } - Node timing
    'time_metadata',
    // Token usage (LLM nodes)
    'usageMetadata',      // { input_tokens, output_tokens, total_tokens } - LLM token usage
    'usage_metadata',     // LangChain snake_case variant
    // Model info
    'model',              // Model name for LLM nodes
    'modelName',
    'model_name',
    // Tools
    'calledTools',        // Tools that were invoked
    'called_tools',
    'toolCalls',
    'tool_calls',
    // HTTP
    'httpRequest',        // HTTP request details
    'httpResponse',       // HTTP response details
    'http_request',
    'http_response',
    // Loop
    'loopInfo',           // Loop iteration info
    'loop_info',
    // Retry/Cache
    'retryInfo',          // Retry attempt info
    'cacheInfo',          // Cache hit/miss info
    // LLM response details
    'llmResponse',        // Raw LLM response object
    'response_metadata',  // LangChain response metadata
]

/**
 * Extract metadata from node output generically.
 *
 * This function extracts known metadata fields from the node's output
 * and returns them in a standardized format. It searches:
 * 1. Top level of nodeResult
 * 2. Inside nodeResult.output
 * 3. Inside nodeResult.state
 * 4. Inside nodeResult.output.llmOutput (for agent nodes)
 *
 * @param nodeResult - The result from the node execution
 * @returns Extracted metadata or undefined if no metadata found
 */
export function extractNodeMetadata(nodeResult: any): NodeMetadata | undefined {
    if (!nodeResult || typeof nodeResult !== 'object') {
        return undefined
    }

    const metadata: NodeMetadata = {}

    // Helper to extract from an object
    const extractFrom = (obj: any) => {
        if (!obj || typeof obj !== 'object') return
        for (const field of KNOWN_METADATA_FIELDS) {
            if (obj[field] !== undefined) {
                // Normalize to camelCase for consistency
                const normalizedField = field.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
                if (metadata[normalizedField] === undefined) {
                    metadata[normalizedField] = obj[field]
                }
            }
        }
    }

    // Extract from various levels
    // Check __nodeMetadata first (preferred location - doesn't pollute API output)
    extractFrom(nodeResult.__nodeMetadata)
    extractFrom(nodeResult)
    extractFrom(nodeResult.output)
    extractFrom(nodeResult.state)

    // For LLM/Agent nodes, also check deeper structures
    if (nodeResult.output?.llmOutput) {
        extractFrom(nodeResult.output.llmOutput)
    }
    if (nodeResult.llmOutput) {
        extractFrom(nodeResult.llmOutput)
    }

    // Only return if we found any metadata
    return Object.keys(metadata).length > 0 ? metadata : undefined
}

/**
 * Extract the node type from a node ID
 *
 * Node IDs follow the pattern: {nodeType}_{index} (e.g., humanInputAgentflow_0)
 * This function extracts the node type by removing the trailing _N suffix.
 */
function extractNodeTypeFromId(nodeId: string): string {
    const match = nodeId.match(/^(.+)_(\d+)$/)
    if (match) {
        return match[1]
    }
    return nodeId
}

/**
 * NodeTracer - Collects execution traces for observability
 */
export class NodeTracer {
    private executionId: string
    private nodeMetadataMap: NodeMetadataMap
    private subgraphMetadata: SubgraphMetadata[]
    private nodeStartTimes: Map<string, string> = new Map()

    /**
     * Create a NodeTracer
     *
     * @param executionId - Unique ID for this execution (for trace correlation)
     * @param nodeMetadataMap - Metadata map for all nodes in the flow
     * @param subgraphMetadata - Optional metadata for subgraphs (ExecuteFlow nodes)
     */
    constructor(
        executionId: string,
        nodeMetadataMap: NodeMetadataMap,
        subgraphMetadata?: SubgraphMetadata[]
    ) {
        this.executionId = executionId
        this.nodeMetadataMap = nodeMetadataMap
        this.subgraphMetadata = subgraphMetadata || []
    }

    /**
     * Check if tracing is enabled
     */
    isEnabled(): boolean {
        return isObservabilityEnabled()
    }

    /**
     * Trace a node execution
     *
     * Call this when a node finishes execution to record the trace.
     *
     * @param nodeId - The node ID (may include subgraph prefixes)
     * @param status - The execution status (FINISHED, ERROR, STOPPED)
     * @param nodeResult - The result from the node execution
     * @param nodeLabel - Human-readable label for the node
     * @param stateBefore - Workflow state snapshot before this node executed
     * @param error - Optional error message if the node failed
     */
    traceNodeExecution(
        nodeId: string,
        status: ExecutionState,
        nodeResult: any,
        nodeLabel: string,
        stateBefore?: Record<string, any>,
        error?: string
    ): void {
        if (!this.isEnabled()) return

        // Track node start time (first time we see this node)
        const now = new Date().toISOString()
        if (!this.nodeStartTimes.has(nodeId)) {
            this.nodeStartTimes.set(nodeId, now)
        }

        // Only trace terminal states
        if (status !== 'FINISHED' && status !== 'ERROR' && status !== 'STOPPED') {
            return
        }

        // Get subgraph info from node ID
        const subgraphInfo = this.getSubgraphInfo(nodeId)
        const originalNodeId = stripPrefixes(nodeId)

        // Get node metadata from appropriate source
        const nodeMeta = this.getNodeMetadata(nodeId, subgraphInfo)

        // Filter out internal LangGraph state fields (starting with __) from nodeResult
        const filteredResult: Record<string, any> = {}
        if (nodeResult) {
            for (const [key, value] of Object.entries(nodeResult)) {
                if (!key.startsWith('__')) {
                    filteredResult[key] = value
                }
            }
        }

        // Build input data
        const inputData: Record<string, any> = {}
        if (stateBefore) {
            inputData.workflowState = stateBefore
        }
        if (nodeMeta) {
            inputData.nodeConfig = {
                label: nodeMeta.label,
                name: nodeMeta.name,
                previousNodeIds: nodeMeta.previousNodeIds
            }
        }

        // Extract node-specific metadata generically from the output
        // LangGraph filters __nodeMetadata from the stream, but it's preserved in __nodeOutputs
        const nodeOutput = nodeResult?.__nodeOutputs?.[originalNodeId]
        const nodeMetadata = extractNodeMetadata(nodeOutput) || extractNodeMetadata(nodeResult)

        // Calculate timing - prefer timeMetadata from node if available
        let startedAt: string
        let completedAt: string
        let durationMs: number

        if (nodeMetadata?.timeMetadata) {
            // Use timing from the node's own tracker (most accurate)
            startedAt = new Date(nodeMetadata.timeMetadata.start).toISOString()
            completedAt = new Date(nodeMetadata.timeMetadata.end).toISOString()
            durationMs = nodeMetadata.timeMetadata.delta
        } else {
            // Fallback to our own tracking
            completedAt = new Date().toISOString()
            startedAt = this.nodeStartTimes.get(nodeId) || completedAt
            durationMs = new Date(completedAt).getTime() - new Date(startedAt).getTime()
        }

        // Get previous node IDs
        const previousNodeIds = nodeMeta?.previousNodeIds || []

        // Add trace step
        addTraceStep(this.executionId, {
            nodeId: nodeId,  // Use full nodeId with prefixes to match flattened graph
            nodeLabel: nodeLabel,
            nodeType: nodeMeta?.name || extractNodeTypeFromId(originalNodeId),
            status,
            startedAt,
            completedAt,
            durationMs,
            input: Object.keys(inputData).length > 0 ? inputData : undefined,
            output: filteredResult,
            stateBefore: stateBefore,
            stateAfter: filteredResult.state,
            error: error,
            subgraph: subgraphInfo ? {
                isSubgraphNode: true,
                parentExecuteFlowNodeId: subgraphInfo.parentExecuteFlowNodeId,
                subgraphFlowId: subgraphInfo.subgraphFlowId,
                subgraphDepth: subgraphInfo.subgraphDepth
            } : undefined,
            previousNodeIds: previousNodeIds,
            metadata: nodeMetadata
        })
    }

    /**
     * Update timing for a node (call when actual duration is known)
     */
    updateNodeTiming(nodeId: string, durationMs: number): void {
        if (!this.isEnabled()) return
        // This is handled by the trace store's updateTraceStep
        // Currently timing is captured at trace time, so this is a no-op
    }

    /**
     * Get subgraph info by parsing the node ID
     */
    private getSubgraphInfo(nodeId: string): {
        subgraphFlowId: string
        parentExecuteFlowNodeId: string
        subgraphDepth: number
    } | undefined {
        const parsed = parseNodeId(nodeId)

        if (!parsed.isSubgraphNode) {
            return undefined
        }

        const parentExecuteFlowNodeId = getParentExecuteFlowNodeId(nodeId)
        if (!parentExecuteFlowNodeId) {
            return undefined
        }

        // Build the full prefixed path to match against metadata
        const fullParentPath = parsed.executeFlowPath.join(NODE_ID_SEPARATOR)

        // Find the subgraphFlowId
        let subgraphFlowId: string | undefined

        for (const meta of this.subgraphMetadata) {
            if (meta.executeFlowNodeId === fullParentPath) {
                subgraphFlowId = meta.subgraphFlowId
                break
            }
        }

        // Fallback for depth 1
        if (!subgraphFlowId && parsed.depth === 1) {
            for (const meta of this.subgraphMetadata) {
                if (meta.executeFlowNodeId === parentExecuteFlowNodeId) {
                    subgraphFlowId = meta.subgraphFlowId
                    break
                }
            }
        }

        if (!subgraphFlowId) {
            subgraphFlowId = 'unknown'
        }

        return {
            subgraphFlowId,
            parentExecuteFlowNodeId,
            subgraphDepth: parsed.depth
        }
    }

    /**
     * Get node metadata from appropriate source
     */
    private getNodeMetadata(
        nodeId: string,
        subgraphInfo?: { subgraphFlowId: string; parentExecuteFlowNodeId: string; subgraphDepth: number }
    ): { label: string; name: string; previousNodeIds: string[] } | undefined {
        if (subgraphInfo) {
            const subgraphMeta = this.subgraphMetadata.find(
                sg => sg.subgraphFlowId === subgraphInfo.subgraphFlowId
            )
            if (!subgraphMeta) {
                return undefined
            }

            const originalId = stripPrefixes(nodeId)
            const singlePrefixedKey = `${subgraphMeta.executeFlowNodeId}${NODE_ID_SEPARATOR}${originalId}`

            if (subgraphMeta.nodeMetadataMap[singlePrefixedKey]) {
                return subgraphMeta.nodeMetadataMap[singlePrefixedKey]
            }

            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }

            return undefined
        }

        if (this.nodeMetadataMap[nodeId]) {
            return this.nodeMetadataMap[nodeId]
        }

        for (const subgraphMeta of this.subgraphMetadata) {
            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }
        }

        return undefined
    }
}

/**
 * Create a NodeTracer instance if observability is enabled
 *
 * @returns NodeTracer instance or undefined if observability is disabled
 */
export function createNodeTracer(
    executionId: string,
    nodeMetadataMap: NodeMetadataMap,
    subgraphMetadata?: SubgraphMetadata[]
): NodeTracer | undefined {
    if (!isObservabilityEnabled()) {
        return undefined
    }
    return new NodeTracer(executionId, nodeMetadataMap, subgraphMetadata)
}
