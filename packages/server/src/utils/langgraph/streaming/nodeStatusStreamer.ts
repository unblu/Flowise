import { RunnableConfig } from '@langchain/core/runnables'
import { IServerSideEventStreamer } from 'flowise-components'
import { IAgentflowExecutedData, ExecutionState, IReactFlowEdge } from '../../../Interface'
import { NodeMetadataMap, SubgraphMetadata } from '../execution/types'
import logger from '../../../utils/logger'

/**
 * Context for tracking subgraph execution
 */
interface SubgraphContext {
    executeFlowNodeId: string
    subgraphFlowId: string
    subgraphFlowName: string
    previousNodeIds: string[]  // ExecuteFlow's predecessors
    depth: number
    lastStreamedNodeId?: string
}

/**
 * Extract the node type from a node ID
 *
 * Node IDs follow the pattern: {nodeType}_{index} (e.g., humanInputAgentflow_0)
 * This function extracts the node type by removing the trailing _N suffix.
 *
 * This is important for subgraph nodes that are not in the parent flow's metadata map.
 * Instead of falling back to the full nodeId, we can extract the actual node type.
 *
 * Examples:
 * - humanInputAgentflow_0 -> humanInputAgentflow
 * - conditionAgentflow_5 -> conditionAgentflow
 * - custom_function_node_12 -> custom_function_node
 *
 * @param nodeId - The full node ID
 * @returns The node type (without the _N suffix)
 */
export function extractNodeTypeFromId(nodeId: string): string {
    // Match pattern: anything followed by underscore and one or more digits at the end
    const match = nodeId.match(/^(.+)_(\d+)$/)
    if (match) {
        return match[1]
    }
    // If no match, return original ID
    return nodeId
}

/**
 * NodeStatusStreamer - Handles all UI streaming for LangGraph execution
 *
 * This class is responsible for keeping the UI in sync with the graph execution.
 * It streams events via Server-Sent Events (SSE) to update the visual representation
 * of the workflow in the frontend.
 *
 * Key responsibilities:
 * 1. Stream node status changes (INPROGRESS, FINISHED, ERROR, STOPPED)
 * 2. Stream execution data for each completed node
 * 3. Restore UI state after a resume from interrupt (see restoreFromCheckpoint)
 * 4. Stream tokens, actions, and flow-level events
 *
 * Note: This is purely for UI synchronization. LangGraph handles the actual
 * state persistence via its checkpointer - this class just informs the UI.
 */
export class NodeStatusStreamer {
    private sseStreamer: IServerSideEventStreamer | undefined
    private chatId: string
    private nodeMetadataMap: NodeMetadataMap
    private executedData: IAgentflowExecutedData[] = []

    // Subgraph support
    private subgraphMetadata: SubgraphMetadata[]
    private executeFlowNodeIds: Set<string>
    private subgraphContextStack: SubgraphContext[] = []
    private executeFlowToLastNode: Map<string, string> = new Map()
    // Track nodeIds that have been streamed from parent (to detect re-entry with same ID from subgraph)
    private streamedParentNodeIds: Set<string> = new Set()

    /**
     * Create a NodeStatusStreamer
     *
     * @param sseStreamer - Optional SSE streamer for real-time UI updates. If undefined,
     *                      executedData is still collected but not streamed.
     * @param chatId - The chat ID for this execution
     * @param nodeMetadataMap - Metadata map for all nodes in the flow
     * @param subgraphMetadata - Optional metadata for subgraphs (ExecuteFlow nodes)
     */
    constructor(
        sseStreamer: IServerSideEventStreamer | undefined,
        chatId: string,
        nodeMetadataMap: NodeMetadataMap,
        subgraphMetadata?: SubgraphMetadata[]
    ) {
        this.sseStreamer = sseStreamer
        this.chatId = chatId
        this.nodeMetadataMap = nodeMetadataMap
        this.subgraphMetadata = subgraphMetadata || []

        // Build set of ExecuteFlow node IDs for quick lookup
        this.executeFlowNodeIds = new Set(
            this.subgraphMetadata.map(sg => sg.executeFlowNodeId)
        )
    }

    /**
     * Get the node metadata map (needed for restoreFromCheckpoint)
     */
    getNodeMetadataMap(): NodeMetadataMap {
        return this.nodeMetadataMap
    }

    /**
     * Get the accumulated executed data array
     */
    getExecutedData(): IAgentflowExecutedData[] {
        return this.executedData
    }

    // =========================================================================
    // Node Status Streaming
    // =========================================================================

    /**
     * Stream node execution status to the UI
     *
     * Called when a node changes state during execution.
     * For terminal states (FINISHED, ERROR, STOPPED), also updates
     * the executed data array and streams it to the UI.
     *
     * Handles subgraph nodes:
     * - Filters out ExecuteFlow nodes (their subgraph nodes are streamed directly)
     * - Marks subgraph nodes with isSubgraphNode, parentExecuteFlowNodeId, subgraphFlowId
     * - Corrects previousNodeIds for subgraph boundary nodes
     *
     * @param nodeId - The node ID
     * @param status - The execution status
     * @param nodeResult - Optional result data from the node
     * @param error - Optional error message
     * @param namespace - Optional namespace array from LangGraph subgraph streaming
     *                    (e.g., ['executeFlow_0'] for nodes in that subgraph)
     */
    streamNodeStatus(nodeId: string, status: ExecutionState, nodeResult?: any, error?: string, namespace?: string[]): void {
        // Skip internal LangGraph nodes (like __interrupt__)
        if (nodeId.startsWith('__')) {
            return
        }

        // Check if this is an ExecuteFlow node - filter it out but track context
        // Only check for parent graph nodes (no namespace)
        if (!namespace && this.isExecuteFlowNode(nodeId)) {
            this.handleExecuteFlowNode(nodeId)
            return
        }

        // Determine if this is a subgraph node and get its context
        // If namespace is provided, use it directly to identify the subgraph
        const subgraphInfo = this.getSubgraphInfo(nodeId, namespace)

        // Get metadata - either from parent map, subgraph map, or extract from ID
        const nodeMeta = this.getNodeMetadata(nodeId, subgraphInfo)
        const nodeLabel = nodeMeta?.label || extractNodeTypeFromId(nodeId)

        logger.debug(`[NodeStreamer] Streaming ${status} for node: ${nodeId}${subgraphInfo ? ' (subgraph)' : ''}`)

        // Stream nextAgentFlow event (node status change) - only if SSE available
        this.sseStreamer?.streamNextAgentFlowEvent(this.chatId, {
            nodeId,
            nodeLabel,
            status,
            ...(error && { error })
        })

        // Update executed data array for terminal states
        if (status === 'FINISHED' || status === 'ERROR' || status === 'STOPPED') {
            // Filter out internal LangGraph state fields (starting with __) from nodeResult
            const filteredResult: Record<string, any> = {}
            if (nodeResult) {
                for (const [key, value] of Object.entries(nodeResult)) {
                    if (!key.startsWith('__')) {
                        filteredResult[key] = value
                    }
                }
            }

            // Determine previousNodeIds - may need correction for subgraph boundaries
            const previousNodeIds = this.getPreviousNodeIds(nodeId, nodeMeta, subgraphInfo)

            // Build executed data with subgraph fields if applicable
            const executedData: IAgentflowExecutedData = {
                nodeId,
                nodeLabel,
                data: {
                    id: nodeId,
                    name: nodeMeta?.name || extractNodeTypeFromId(nodeId),
                    ...filteredResult,
                    ...(error && { error })
                },
                previousNodeIds,
                status,
                // Add subgraph fields if this is a subgraph node
                ...(subgraphInfo && {
                    isSubgraphNode: true,
                    parentExecuteFlowNodeId: subgraphInfo.executeFlowNodeId,
                    subgraphFlowId: subgraphInfo.subgraphFlowId,
                    subgraphDepth: subgraphInfo.depth
                })
            }
            this.executedData.push(executedData)

            // Track last streamed node for this subgraph (for connecting parent nodes after)
            if (subgraphInfo) {
                this.executeFlowToLastNode.set(subgraphInfo.executeFlowNodeId, nodeId)
            } else {
                // Track parent node IDs (for disambiguating same nodeId in parent vs subgraph)
                this.streamedParentNodeIds.add(nodeId)
            }

            // Stream agentFlowExecutedData event - only if SSE available
            this.sseStreamer?.streamAgentFlowExecutedDataEvent(this.chatId, this.executedData)
        }
    }

    // =========================================================================
    // Subgraph Support Methods
    // =========================================================================

    /**
     * Check if a node is an ExecuteFlow node
     */
    private isExecuteFlowNode(nodeId: string): boolean {
        return this.executeFlowNodeIds.has(nodeId)
    }

    /**
     * Handle ExecuteFlow node - set up context for its subgraph
     */
    private handleExecuteFlowNode(nodeId: string): void {
        const subgraphMeta = this.subgraphMetadata.find(sg => sg.executeFlowNodeId === nodeId)
        if (!subgraphMeta) return

        const parentMeta = this.nodeMetadataMap[nodeId]
        const depth = this.subgraphContextStack.length + 1

        // Push context for this subgraph
        this.subgraphContextStack.push({
            executeFlowNodeId: nodeId,
            subgraphFlowId: subgraphMeta.subgraphFlowId,
            subgraphFlowName: subgraphMeta.subgraphFlowName,
            previousNodeIds: parentMeta?.previousNodeIds || [],
            depth
        })

        logger.debug(`[NodeStreamer] ExecuteFlow ${nodeId} filtered, subgraph context depth: ${depth}`)
    }

    /**
     * Get subgraph info for a node
     * Returns the subgraph context if the node is part of a subgraph, undefined otherwise
     *
     * @param nodeId - The node ID
     * @param namespace - Optional namespace from LangGraph subgraph streaming.
     *                    If provided, this directly identifies the subgraph hierarchy.
     *                    e.g., ['executeFlow_0'] means node is in that subgraph
     *
     * Handles the edge case where the same nodeId exists in both parent and subgraph:
     * - First occurrence: treated as parent node (if in parent metadata)
     * - Subsequent occurrences: treated as subgraph node (if in subgraph metadata)
     */
    private getSubgraphInfo(nodeId: string, namespace?: string[]): SubgraphContext | undefined {
        // If namespace is provided and non-empty, use it to directly identify the subgraph
        if (namespace && namespace.length > 0) {
            // The namespace is an array of ExecuteFlow node IDs forming the path to this node
            // e.g., ['executeFlow_0'] for direct subgraph, ['executeFlow_0', 'executeFlow_1'] for nested
            const immediateParentId = namespace[namespace.length - 1]

            // Find the subgraph metadata for this ExecuteFlow
            const subgraphMeta = this.subgraphMetadata.find(
                sg => sg.executeFlowNodeId === immediateParentId
            )

            if (subgraphMeta) {
                // Check if we already have context for this subgraph
                const existingContext = this.subgraphContextStack.find(
                    ctx => ctx.executeFlowNodeId === immediateParentId
                )

                if (existingContext) {
                    return existingContext
                }

                // Create new context for this subgraph
                const parentMeta = this.nodeMetadataMap[immediateParentId]
                const depth = namespace.length

                const context: SubgraphContext = {
                    executeFlowNodeId: immediateParentId,
                    subgraphFlowId: subgraphMeta.subgraphFlowId,
                    subgraphFlowName: subgraphMeta.subgraphFlowName,
                    previousNodeIds: parentMeta?.previousNodeIds || [],
                    depth
                }

                this.subgraphContextStack.push(context)
                logger.debug(`[NodeStreamer] Created subgraph context from namespace: ${immediateParentId}, depth=${depth}`)
                return context
            }

            // Namespace provided but no metadata found - this shouldn't happen
            // but we can still create a basic context
            logger.warn(`[NodeStreamer] Namespace provided but no subgraph metadata found for ${immediateParentId}`)
            return {
                executeFlowNodeId: immediateParentId,
                subgraphFlowId: 'unknown',
                subgraphFlowName: 'Unknown Subgraph',
                previousNodeIds: [],
                depth: namespace.length
            }
        }

        // Fallback: No namespace provided, use legacy metadata-based detection
        const isInParentMetadata = !!this.nodeMetadataMap[nodeId]
        const wasAlreadyStreamedAsParent = this.streamedParentNodeIds.has(nodeId)

        // If node is in parent metadata AND hasn't been streamed yet, it's a parent node
        if (isInParentMetadata && !wasAlreadyStreamedAsParent) {
            return undefined
        }

        // Check if node is in any subgraph's metadata
        for (const subgraphMeta of this.subgraphMetadata) {
            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                // Found in a subgraph - get or create context
                const existingContext = this.subgraphContextStack.find(
                    ctx => ctx.executeFlowNodeId === subgraphMeta.executeFlowNodeId
                )

                if (existingContext) {
                    return existingContext
                }

                // Context not set up yet (ExecuteFlow wasn't streamed first)
                // This can happen in some execution orders - set up context now
                const parentMeta = this.nodeMetadataMap[subgraphMeta.executeFlowNodeId]
                const depth = this.calculateSubgraphDepth(subgraphMeta.executeFlowNodeId)

                const context: SubgraphContext = {
                    executeFlowNodeId: subgraphMeta.executeFlowNodeId,
                    subgraphFlowId: subgraphMeta.subgraphFlowId,
                    subgraphFlowName: subgraphMeta.subgraphFlowName,
                    previousNodeIds: parentMeta?.previousNodeIds || [],
                    depth
                }

                this.subgraphContextStack.push(context)
                return context
            }
        }

        return undefined
    }

    /**
     * Calculate the depth of a subgraph (for nested subgraphs)
     */
    private calculateSubgraphDepth(executeFlowNodeId: string): number {
        // Check if this ExecuteFlow is itself in a subgraph
        for (const subgraphMeta of this.subgraphMetadata) {
            if (subgraphMeta.nodeMetadataMap[executeFlowNodeId]) {
                // This ExecuteFlow is in another subgraph - recurse
                return 1 + this.calculateSubgraphDepth(subgraphMeta.executeFlowNodeId)
            }
        }
        return 1
    }

    /**
     * Get node metadata from appropriate source
     *
     * Priority depends on context:
     * - If subgraphInfo is provided, ONLY use that specific subgraph's metadata
     *   (don't fall back to other subgraphs - this prevents the stale metadata bug
     *   when multiple subflows have nodes with the same ID)
     * - Otherwise, prefer parent metadata, then search all subgraphs as fallback
     */
    private getNodeMetadata(nodeId: string, subgraphInfo?: SubgraphContext): { label: string; name: string; previousNodeIds: string[] } | undefined {
        // If we're in a subgraph context, ONLY use that specific subgraph's metadata
        // This is critical for the case where multiple subflows have nodes with the same ID
        // (e.g., unbluTextMessageAgentflow_0 exists in both Greeting and Echo subflows)
        if (subgraphInfo) {
            const subgraphMeta = this.subgraphMetadata.find(
                sg => sg.executeFlowNodeId === subgraphInfo.executeFlowNodeId
            )
            if (subgraphMeta?.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }
            // When subgraphInfo is provided but node not found in that specific subgraph,
            // DO NOT search other subgraphs - return undefined to let caller fall back
            // to extracting node type from the ID. This prevents returning stale metadata
            // from a different subgraph.
            return undefined
        }

        // No subgraph context - use parent metadata first
        if (this.nodeMetadataMap[nodeId]) {
            return this.nodeMetadataMap[nodeId]
        }

        // Fallback for legacy behavior (no namespace provided): check all subgraph metadata
        // This only runs when subgraphInfo is undefined (i.e., no explicit namespace)
        for (const subgraphMeta of this.subgraphMetadata) {
            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }
        }

        return undefined
    }

    /**
     * Get previousNodeIds with corrections for subgraph boundaries
     */
    private getPreviousNodeIds(
        nodeId: string,
        nodeMeta: { previousNodeIds: string[] } | undefined,
        subgraphInfo?: SubgraphContext
    ): string[] {
        // Helper to replace ExecuteFlow IDs with their last subgraph node
        const replaceExecuteFlowIds = (ids: string[]): string[] => {
            return ids.map(prevId => {
                if (this.executeFlowNodeIds.has(prevId)) {
                    const lastSubgraphNode = this.executeFlowToLastNode.get(prevId)
                    return lastSubgraphNode || prevId
                }
                return prevId
            })
        }

        // For parent nodes: check if any previousNodeId is an ExecuteFlow
        // If so, replace with the last node from that subgraph
        if (!subgraphInfo && nodeMeta?.previousNodeIds) {
            return replaceExecuteFlowIds(nodeMeta.previousNodeIds)
        }

        // For subgraph nodes
        if (subgraphInfo) {
            const subgraphPreviousNodeIds = nodeMeta?.previousNodeIds || []

            // If this is the first node in the subgraph (no predecessors in subgraph)
            // connect it to ExecuteFlow's predecessors
            if (subgraphPreviousNodeIds.length === 0) {
                // Also need to replace any ExecuteFlow in the predecessors
                // (for chained ExecuteFlow nodes: start -> executeFlow1 -> executeFlow2)
                return replaceExecuteFlowIds(subgraphInfo.previousNodeIds)
            }

            // Otherwise keep internal subgraph edges
            return subgraphPreviousNodeIds
        }

        return nodeMeta?.previousNodeIds || []
    }

    // =========================================================================
    // UI State Restoration (for Resume after Interrupt)
    // =========================================================================

    /**
     * Restore UI state from LangGraph checkpoint after a resume
     *
     * WHY THIS IS NEEDED:
     * When a user resumes a flow after a HumanInput interrupt, LangGraph
     * automatically restores the execution state from its checkpoint.
     * However, the UI has no knowledge of this - it needs to be told which
     * nodes were already executed so it can display them correctly.
     *
     * WHAT THIS DOES:
     * 1. Reads the current graph state from the checkpoint
     * 2. Finds which node was interrupted (the HumanInput node)
     * 3. Traverses backwards through the graph to find all nodes that
     *    must have been executed before the interrupt
     * 4. Streams FINISHED status for each of those nodes to the UI
     *
     * IMPORTANT: This does NOT affect LangGraph's execution - it only
     * updates the UI. LangGraph handles state restoration internally.
     *
     * @param compiledGraph - The compiled LangGraph instance
     * @param config - The runnable config with thread_id
     */
    async restoreFromCheckpoint(compiledGraph: any, config: RunnableConfig): Promise<void> {
        try {
            logger.debug(`[NodeStreamer] Restoring UI state from checkpoint`)

            // Get current state from LangGraph checkpoint
            const currentState = await compiledGraph.getState(config)

            // Find which node was interrupted
            const interruptedNodeId = this.findInterruptedNode(currentState)
            if (!interruptedNodeId) {
                logger.debug(`[NodeStreamer] No interrupted node found in checkpoint`)
                return
            }

            logger.debug(`[NodeStreamer] Found interrupted node: ${interruptedNodeId}`)

            // Find all nodes that were executed before the interrupt
            // by traversing backwards through the graph structure
            const executedNodeIds = this.findPreviouslyExecutedNodes(interruptedNodeId)
            logger.debug(`[NodeStreamer] Found ${executedNodeIds.size} previously executed nodes`)

            // Add each executed node to our tracking array (in topological order)
            for (const nodeId of Object.keys(this.nodeMetadataMap)) {
                if (executedNodeIds.has(nodeId)) {
                    this.addExecutedNode(nodeId, 'FINISHED')
                }
            }

            // Stream the restored state to the UI
            this.streamAllExecutedData()

            logger.debug(`[NodeStreamer] UI state restored for ${executedNodeIds.size} nodes, executedData.length=${this.executedData.length}`)
        } catch (error) {
            // Don't fail the execution if UI restore fails - just log a warning
            logger.warn(`[NodeStreamer] Could not restore UI state from checkpoint: ${error}`)
        }
    }

    /**
     * Find the interrupted node from the LangGraph state
     *
     * LangGraph stores interrupt information in two places:
     * 1. tasks[].interrupts - for nodes that called interrupt()
     * 2. next[] - for nodes that are waiting to execute
     */
    private findInterruptedNode(currentState: any): string | undefined {
        // Method 1: Check tasks for interrupts (preferred)
        const interruptedTask = currentState?.tasks?.find((t: any) => t.interrupts?.length > 0)
        if (interruptedTask?.name) {
            return interruptedTask.name
        }

        // Method 2: Check 'next' array (nodes waiting to execute)
        if (currentState?.next?.length > 0) {
            return currentState.next[0]
        }

        return undefined
    }

    /**
     * Find all nodes that were executed before the given node
     *
     * Uses backwards graph traversal: starting from the interrupted node,
     * follow the edges backwards to find all predecessor nodes.
     * These must have been executed for the flow to reach the interrupt point.
     */
    private findPreviouslyExecutedNodes(interruptedNodeId: string): Set<string> {
        const executedNodeIds = new Set<string>()
        const nodesToCheck = [interruptedNodeId]

        while (nodesToCheck.length > 0) {
            const nodeId = nodesToCheck.pop()!

            // Skip if already processed
            if (executedNodeIds.has(nodeId)) {
                continue
            }

            const nodeMeta = this.nodeMetadataMap[nodeId]
            if (!nodeMeta) {
                continue
            }

            // Add all predecessor nodes to the check list
            for (const prevNodeId of nodeMeta.previousNodeIds) {
                if (!executedNodeIds.has(prevNodeId)) {
                    nodesToCheck.push(prevNodeId)
                }
            }

            // Mark as executed (except the interrupted node itself - it's still pending)
            if (nodeId !== interruptedNodeId) {
                executedNodeIds.add(nodeId)
            }
        }

        return executedNodeIds
    }

    /**
     * Add a node to the executed data array (for restore)
     *
     * Used when restoring UI state - we don't have the actual output/state
     * data, just the fact that the node was executed.
     */
    private addExecutedNode(nodeId: string, status: ExecutionState = 'FINISHED'): void {
        const nodeMeta = this.nodeMetadataMap[nodeId]
        if (!nodeMeta) return

        this.executedData.push({
            nodeId,
            nodeLabel: nodeMeta.label,
            data: {
                name: nodeMeta.name,
                output: undefined,
                state: undefined
            },
            previousNodeIds: nodeMeta.previousNodeIds,
            status
        })
    }

    /**
     * Stream all accumulated executed data to UI
     *
     * Sends FINISHED status for each node and the complete executed data array.
     * Used after restoring state from checkpoint.
     */
    private streamAllExecutedData(): void {
        if (this.executedData.length === 0) return

        // Stream each node as FINISHED - only if SSE available
        for (const data of this.executedData) {
            this.sseStreamer?.streamNextAgentFlowEvent(this.chatId, {
                nodeId: data.nodeId,
                nodeLabel: data.nodeLabel,
                status: 'FINISHED'
            })
        }

        // Stream the complete executed data array - only if SSE available
        this.sseStreamer?.streamAgentFlowExecutedDataEvent(this.chatId, this.executedData)
    }

    // =========================================================================
    // Basic SSE Event Streaming
    // =========================================================================

    /**
     * Stream start event - signals beginning of a new message
     */
    streamStart(): void {
        this.sseStreamer?.streamStartEvent(this.chatId, '')
    }

    /**
     * Stream token event - for streaming text output
     */
    streamToken(token: string): void {
        this.sseStreamer?.streamTokenEvent(this.chatId, token)
    }

    /**
     * Stream custom event
     */
    streamCustomEvent(eventType: string, data: any): void {
        this.sseStreamer?.streamCustomEvent(this.chatId, eventType, data)
    }

    /**
     * Stream agent flow event (FINISHED, STOPPED, ERROR)
     * Signals the overall flow status
     */
    streamFlowEvent(status: 'FINISHED' | 'STOPPED' | 'ERROR'): void {
        this.sseStreamer?.streamAgentFlowEvent(this.chatId, status)
    }

    /**
     * Stream action event (for HumanInput buttons/forms)
     */
    streamAction(action: any): void {
        this.sseStreamer?.streamActionEvent(this.chatId, action)
    }

    /**
     * Stream end event - signals end of current message
     */
    streamEnd(): void {
        this.sseStreamer?.streamEndEvent(this.chatId)
    }
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Build a map of node metadata from the flow data
 *
 * Creates a lookup table with:
 * - label: Display name for the node
 * - name: Internal node type name
 * - previousNodeIds: IDs of nodes that connect TO this node (for backwards traversal)
 *
 * Used for streaming node execution status to the UI.
 */
export function buildNodeMetadataMap(nodes: any[], edges: IReactFlowEdge[]): NodeMetadataMap {
    // Build reverse edge map (target -> sources)
    // This tells us which nodes lead INTO each node
    const reverseEdges: Record<string, string[]> = {}
    for (const edge of edges) {
        if (!reverseEdges[edge.target]) {
            reverseEdges[edge.target] = []
        }
        reverseEdges[edge.target].push(edge.source)
    }

    // Build node metadata map
    const nodeMetadataMap: NodeMetadataMap = {}
    for (const node of nodes) {
        nodeMetadataMap[node.id] = {
            label: node.data.label || node.data.name || extractNodeTypeFromId(node.id),
            name: node.data.name || extractNodeTypeFromId(node.id),
            previousNodeIds: reverseEdges[node.id] || []
        }
    }

    return nodeMetadataMap
}
