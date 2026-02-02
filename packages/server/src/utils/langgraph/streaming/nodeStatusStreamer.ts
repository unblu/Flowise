import { RunnableConfig } from '@langchain/core/runnables'
import { IServerSideEventStreamer } from 'flowise-components'
import { IAgentflowExecutedData, ExecutionState, IReactFlowEdge } from '../../../Interface'
import { NodeMetadataMap, SubgraphMetadata } from '../execution/types'
import { parseNodeId, getParentExecuteFlowNodeId, stripPrefixes, NODE_ID_SEPARATOR } from '../flattening'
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

        // Skip virtual nodes (they're internal to subflow execution)
        // Check by stripping prefixes from the node ID
        const originalId = stripPrefixes(nodeId)
        if (originalId === '__inputTransformer' || originalId.startsWith('__executeFlowInputTransformer')) {
            logger.debug(`[NodeStreamer] Filtering __inputTransformer node: ${nodeId}`)
            return
        }
        // Note: Output collectors use the ExecuteFlow ID as their node ID, not '__executeFlowOutputCollector'
        // They're filtered by isExecuteFlowNode below since their ID matches an ExecuteFlow node ID

        // Check if this is an ExecuteFlow node - filter it out but track context
        // ExecuteFlow nodes are filtered at ANY depth (including nested subgraphs)
        // Their content nodes are streamed directly with proper subgraph metadata
        if (this.isExecuteFlowNode(nodeId)) {
            this.handleExecuteFlowNode(nodeId, namespace)
            return
        }

        // Determine if this is a subgraph node and get its context
        // Try multiple detection strategies in order:
        // 1. Prefixed node ID parsing (Flatten Before Build approach)
        // 2. Namespace parameter (LangGraph streaming approach)
        // 3. Metadata lookup (fallback)
        let subgraphInfo: {
            subgraphFlowId: string
            parentExecuteFlowNodeId: string
            subgraphDepth: number
            executeFlowPreviousNodeIds?: string[]  // For first subgraph node correction
        } | undefined = this.getSubgraphInfoSimplified(nodeId)
        if (!subgraphInfo) {
            // Fallback to namespace/metadata-based detection
            const legacyContext = this.getSubgraphInfo(nodeId, namespace)
            if (legacyContext) {
                subgraphInfo = {
                    subgraphFlowId: legacyContext.subgraphFlowId,
                    parentExecuteFlowNodeId: legacyContext.executeFlowNodeId,
                    subgraphDepth: legacyContext.depth,
                    executeFlowPreviousNodeIds: legacyContext.previousNodeIds
                }
            }
        }

        // Get metadata - either from parent map, subgraph map, or extract from ID
        const nodeMeta = this.getNodeMetadata(nodeId, subgraphInfo)

        // Get original node ID (without prefixes) for display
        const originalNodeId = stripPrefixes(nodeId)
        const nodeLabel = nodeMeta?.label || extractNodeTypeFromId(originalNodeId)

        logger.debug(`[NodeStreamer] Streaming ${status} for node: ${nodeId}${subgraphInfo ? ` (subgraph depth=${subgraphInfo.subgraphDepth}, parent=${subgraphInfo.parentExecuteFlowNodeId}, flowId=${subgraphInfo.subgraphFlowId})` : ''}`)

        // Stream nextAgentFlow event (node status change) - only if SSE available
        // Use original (unprefixed) nodeId for backwards compatibility
        this.sseStreamer?.streamNextAgentFlowEvent(this.chatId, {
            nodeId: originalNodeId,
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

            // Get the original node ID (without prefixes) for display and backwards compatibility
            const originalNodeId = stripPrefixes(nodeId)

            // Strip prefixes from previousNodeIds for backwards compatibility
            const strippedPreviousNodeIds = previousNodeIds.map(id => stripPrefixes(id))

            // Build executed data with subgraph fields if applicable
            // With "Flatten Before Build", we can now properly populate parentExecuteFlowNodeId and subgraphDepth
            // NOTE: We use originalNodeId (stripped) for backwards compatibility with existing tests/UI
            const executedData: IAgentflowExecutedData = {
                nodeId: originalNodeId,
                nodeLabel,
                data: {
                    id: originalNodeId,
                    name: nodeMeta?.name || extractNodeTypeFromId(originalNodeId),
                    ...filteredResult,
                    ...(error && { error })
                },
                previousNodeIds: strippedPreviousNodeIds,
                status,
                // Add subgraph fields if this is a subgraph node
                // With flattened node IDs, we can now reliably determine all subgraph info
                ...(subgraphInfo && {
                    isSubgraphNode: true,
                    parentExecuteFlowNodeId: subgraphInfo.parentExecuteFlowNodeId,
                    subgraphFlowId: subgraphInfo.subgraphFlowId,
                    subgraphDepth: subgraphInfo.subgraphDepth
                })
            }
            this.executedData.push(executedData)

            // Track node for later use
            if (subgraphInfo) {
                // Track last streamed node for each ExecuteFlow (for previousNodeIds correction)
                // Use original nodeId for tracking since that's what we'll report
                for (const meta of this.subgraphMetadata) {
                    if (meta.subgraphFlowId === subgraphInfo.subgraphFlowId) {
                        this.executeFlowToLastNode.set(meta.executeFlowNodeId, originalNodeId)
                    }
                }
            } else {
                // Track parent node IDs (for disambiguating same nodeId in parent vs subgraph)
                this.streamedParentNodeIds.add(originalNodeId)
            }

            // Stream agentFlowExecutedData event - only if SSE available
            this.sseStreamer?.streamAgentFlowExecutedDataEvent(this.chatId, this.executedData)
        }
    }

    // =========================================================================
    // Subgraph Support Methods
    // =========================================================================

    /**
     * Check if a node is an ExecuteFlow node (or output collector using ExecuteFlow ID)
     *
     * With flattened graphs, ExecuteFlow nodes are replaced by output collectors
     * that use the ExecuteFlow node ID. We filter these out since they're internal.
     *
     * Only filters nodes whose ID EXACTLY matches an ExecuteFlow node ID from metadata.
     * This includes both unprefixed (e.g., 'executeFlowAgentflow_5') and prefixed
     * (e.g., 'executeFlowAgentflow_5$executeFlowAgentflow_0') output collectors.
     */
    private isExecuteFlowNode(nodeId: string): boolean {
        // Direct match: nodeId is exactly in the executeFlowNodeIds set
        // This includes both top-level and nested (prefixed) ExecuteFlow IDs
        if (this.executeFlowNodeIds.has(nodeId)) {
            return true
        }

        // Also check the stripped version for backwards compatibility
        // But ONLY if it exactly matches an executeFlow pattern
        const originalId = stripPrefixes(nodeId)
        if (originalId.startsWith('executeFlowAgentflow') && this.executeFlowNodeIds.has(originalId)) {
            return true
        }

        return false
    }

    /**
     * Get subgraph info by parsing the node ID.
     *
     * With the "Flatten Before Build" architecture, subgraph information is
     * encoded directly in the node ID as prefixes. For example:
     * - executeFlow_0$llmAgentflow_0 -> depth 1, parent executeFlow_0
     * - executeFlow_0$executeFlow_1$directReply_0 -> depth 2, parent executeFlow_1
     *
     * This method parses the node ID and looks up the subgraphFlowId from metadata.
     *
     * @param nodeId - The node ID to check (may be prefixed)
     * @returns Subgraph info if node is in a subgraph, undefined otherwise
     */
    private getSubgraphInfoSimplified(nodeId: string): {
        subgraphFlowId: string
        parentExecuteFlowNodeId: string
        subgraphDepth: number
    } | undefined {
        // Parse the node ID to extract subgraph information
        const parsed = parseNodeId(nodeId)

        // If not a subgraph node, return undefined
        if (!parsed.isSubgraphNode) {
            return undefined
        }

        // Get the immediate parent ExecuteFlow node ID (last element in executeFlowPath)
        const parentExecuteFlowNodeId = getParentExecuteFlowNodeId(nodeId)
        if (!parentExecuteFlowNodeId) {
            return undefined
        }

        // Build the full prefixed path to match against metadata
        // For nodeId 'ef5$ef0$node', the full parent path is 'ef5$ef0'
        // We need to find metadata where executeFlowNodeId matches this full path
        const fullParentPath = parsed.executeFlowPath.join(NODE_ID_SEPARATOR)

        // Find the subgraphFlowId by looking up the FULL prefixed ExecuteFlow path
        let subgraphFlowId: string | undefined

        // First, try to find by matching the full prefixed executeFlowNodeId
        // This handles nested flows where metadata has prefixed IDs like 'ef5$ef0'
        for (const meta of this.subgraphMetadata) {
            if (meta.executeFlowNodeId === fullParentPath) {
                subgraphFlowId = meta.subgraphFlowId
                break
            }
        }

        // Fallback for depth 1: try matching just the immediate parent
        // (for backwards compatibility with non-nested flows)
        if (!subgraphFlowId && parsed.depth === 1) {
            for (const meta of this.subgraphMetadata) {
                if (meta.executeFlowNodeId === parentExecuteFlowNodeId) {
                    subgraphFlowId = meta.subgraphFlowId
                    break
                }
            }
        }

        // If we still can't find it, use a placeholder
        if (!subgraphFlowId) {
            logger.warn(`[NodeStreamer] Could not find subgraphFlowId for node ${nodeId} (fullParentPath: ${fullParentPath})`)
            subgraphFlowId = 'unknown'
        }

        return {
            subgraphFlowId,
            parentExecuteFlowNodeId,
            subgraphDepth: parsed.depth
        }
    }

    /**
     * Handle ExecuteFlow node - filter it from output.
     *
     * ExecuteFlow nodes are not streamed to the UI. Their content (subgraph nodes)
     * are streamed directly with subgraph metadata.
     *
     * Note: We track the ExecuteFlow node ID so we can later update executeFlowToLastNode
     * when subgraph nodes are streamed. This allows parent nodes that follow the ExecuteFlow
     * to have correct previousNodeIds (pointing to the last subgraph node instead of the ExecuteFlow).
     */
    private handleExecuteFlowNode(nodeId: string, namespace?: string[]): void {
        // ExecuteFlow nodes are filtered - not streamed to UI
        // The subgraph's content will be streamed with isSubgraphNode: true
        logger.debug(`[NodeStreamer] ExecuteFlow ${nodeId} filtered from output`)

        // Track this ExecuteFlow for the executeFlowToLastNode mapping
        // Initialize with the nodeId itself - will be updated as subgraph nodes stream
        if (!this.executeFlowToLastNode.has(nodeId)) {
            this.executeFlowToLastNode.set(nodeId, nodeId)
        }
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
            const depth = namespace.length

            // Check if we already have context for this EXACT subgraph (same nodeId AND depth)
            // This is important when the same nodeId exists at multiple nesting levels
            const existingContext = this.subgraphContextStack.find(
                ctx => ctx.executeFlowNodeId === immediateParentId && ctx.depth === depth
            )

            if (existingContext) {
                return existingContext
            }

            // Find the correct subgraph metadata using the full namespace path
            // This is critical when there are multiple ExecuteFlow nodes with the same ID
            // at different nesting levels (e.g., executeFlowAgentflow_0 in parent AND in a subflow)
            const correctSubgraphMeta = this.findSubgraphMetadataByNamespace(namespace)

            if (correctSubgraphMeta) {
                // Get previousNodeIds from appropriate metadata based on depth
                const previousNodeIds = this.getPreviousNodeIdsForExecuteFlow(immediateParentId, namespace)

                const context: SubgraphContext = {
                    executeFlowNodeId: immediateParentId,
                    subgraphFlowId: correctSubgraphMeta.subgraphFlowId,
                    subgraphFlowName: correctSubgraphMeta.subgraphFlowName,
                    previousNodeIds,
                    depth
                }

                this.subgraphContextStack.push(context)
                logger.debug(`[NodeStreamer] Created subgraph context from namespace: ${immediateParentId}, depth=${depth}, flowId=${correctSubgraphMeta.subgraphFlowId}`)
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
     * Find the correct SubgraphMetadata using the full namespace path.
     *
     * This is critical when there are multiple ExecuteFlow nodes with the same ID
     * at different nesting levels. For example:
     * - Parent has executeFlowAgentflow_0 → SubflowA
     * - SubflowA also has executeFlowAgentflow_0 → SubflowB
     *
     * When namespace = ['executeFlowAgentflow_0', 'executeFlowAgentflow_0']:
     * - namespace[0] refers to the ExecuteFlow in the PARENT flow → SubflowA
     * - namespace[1] refers to the ExecuteFlow INSIDE SubflowA → SubflowB
     *
     * Algorithm using sourceFlowId:
     * - sourceFlowId tells us WHICH FLOW contains the ExecuteFlow node
     * - For depth 1: sourceFlowId should NOT be any known subgraphFlowId (it's the parent flow)
     * - For depth > 1: sourceFlowId should match the ancestor's subgraphFlowId
     */
    private findSubgraphMetadataByNamespace(namespace: string[]): SubgraphMetadata | undefined {
        if (namespace.length === 0) return undefined

        const immediateParentId = namespace[namespace.length - 1]

        // Collect all known subgraph flow IDs (these are target flows, not source flows)
        const knownSubgraphFlowIds = new Set(this.subgraphMetadata.map(sg => sg.subgraphFlowId))

        if (namespace.length === 1) {
            // Depth 1: The ExecuteFlow should be in the parent flow (not in any subgraph)
            // So sourceFlowId should NOT be one of the subgraph flow IDs
            const match = this.subgraphMetadata.find(sg =>
                sg.executeFlowNodeId === immediateParentId &&
                !knownSubgraphFlowIds.has(sg.sourceFlowId)
            )

            if (match) {
                return match
            }

            // Fallback for legacy metadata without sourceFlowId: use nodeMetadataMap check
            if (!this.nodeMetadataMap[immediateParentId]) {
                return undefined
            }

            return this.subgraphMetadata.find(sg => sg.executeFlowNodeId === immediateParentId)
        }

        // Depth > 1: The ExecuteFlow is in an ancestor subgraph
        const ancestorNamespace = namespace.slice(0, -1)
        const ancestorSubgraph = this.findSubgraphMetadataByNamespace(ancestorNamespace)

        if (!ancestorSubgraph) {
            logger.warn(`[NodeStreamer] Could not find ancestor subgraph for namespace: ${namespace.join(' > ')}`)
            return this.subgraphMetadata.find(sg => sg.executeFlowNodeId === immediateParentId)
        }

        // The ExecuteFlow must be IN the ancestor's flow (sourceFlowId matches ancestor's subgraphFlowId)
        const match = this.subgraphMetadata.find(sg =>
            sg.executeFlowNodeId === immediateParentId &&
            sg.sourceFlowId === ancestorSubgraph.subgraphFlowId
        )

        if (match) {
            return match
        }

        // Fallback for legacy metadata without sourceFlowId
        // Verify the ExecuteFlow exists in the ancestor's nodeMetadataMap
        if (!ancestorSubgraph.nodeMetadataMap[immediateParentId]) {
            logger.warn(`[NodeStreamer] ExecuteFlow ${immediateParentId} not found in ancestor subgraph`)
            return undefined
        }

        // Find SubgraphMetadata that's different from the ancestor
        return this.subgraphMetadata.find(sg => {
            if (sg.executeFlowNodeId !== immediateParentId) return false
            if (sg.subgraphFlowId === ancestorSubgraph.subgraphFlowId) return false
            return true
        })
    }

    /**
     * Get previousNodeIds for an ExecuteFlow node using namespace context.
     *
     * For depth 1: Look in parent flow's nodeMetadataMap
     * For depth > 1: Look in the ancestor subgraph's nodeMetadataMap
     */
    private getPreviousNodeIdsForExecuteFlow(executeFlowNodeId: string, namespace: string[]): string[] {
        if (namespace.length === 1) {
            // Depth 1: ExecuteFlow is in parent flow
            return this.nodeMetadataMap[executeFlowNodeId]?.previousNodeIds || []
        }

        // Depth > 1: ExecuteFlow is in an ancestor subgraph
        const ancestorNamespace = namespace.slice(0, -1)
        const ancestorSubgraph = this.findSubgraphMetadataByNamespace(ancestorNamespace)

        if (ancestorSubgraph?.nodeMetadataMap[executeFlowNodeId]) {
            return ancestorSubgraph.nodeMetadataMap[executeFlowNodeId].previousNodeIds
        }

        // Fallback: search all subgraph metadata
        for (const sg of this.subgraphMetadata) {
            if (sg.nodeMetadataMap[executeFlowNodeId]) {
                return sg.nodeMetadataMap[executeFlowNodeId].previousNodeIds
            }
        }

        return []
    }

    /**
     * Get node metadata from appropriate source
     *
     * With flattened node IDs (prefixed), we need to handle two cases:
     * 1. Parent nodes: Look up directly by nodeId
     * 2. Subgraph nodes: Construct the single-prefixed key (metadata uses single prefix per level)
     */
    private getNodeMetadata(nodeId: string, subgraphInfo?: { subgraphFlowId: string; parentExecuteFlowNodeId: string; subgraphDepth: number }): { label: string; name: string; previousNodeIds: string[] } | undefined {
        // If we're in a subgraph context, look up in that subgraph's metadata
        if (subgraphInfo) {
            const subgraphMeta = this.subgraphMetadata.find(
                sg => sg.subgraphFlowId === subgraphInfo.subgraphFlowId
            )
            if (!subgraphMeta) {
                return undefined
            }

            // The metadata map uses single-prefixed keys (e.g., executeFlow_0:finishDialog_0)
            // but the actual nodeId may be multi-prefixed (e.g., executeFlow_5:executeFlow_0:finishDialog_0)
            // Construct the single-prefixed key: parentExecuteFlowNodeId + originalNodeId
            const originalId = stripPrefixes(nodeId)
            const singlePrefixedKey = `${subgraphMeta.executeFlowNodeId}${NODE_ID_SEPARATOR}${originalId}`

            if (subgraphMeta.nodeMetadataMap[singlePrefixedKey]) {
                return subgraphMeta.nodeMetadataMap[singlePrefixedKey]
            }

            // Fallback: try the full nodeId (for backwards compatibility)
            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }

            return undefined
        }

        // No subgraph context - use parent metadata
        if (this.nodeMetadataMap[nodeId]) {
            return this.nodeMetadataMap[nodeId]
        }

        // Fallback: search all subgraph metadata (for backwards compatibility)
        for (const subgraphMeta of this.subgraphMetadata) {
            if (subgraphMeta.nodeMetadataMap[nodeId]) {
                return subgraphMeta.nodeMetadataMap[nodeId]
            }
        }

        return undefined
    }

    /**
     * Get previousNodeIds for a node.
     *
     * With flattened graphs, previousNodeIds are already correctly set during
     * the flattening process. We just return them as-is.
     *
     * For nodes that follow an ExecuteFlow, the edge was reconnected during
     * flattening to point to the subgraph's terminal nodes instead.
     */
    private getPreviousNodeIds(
        nodeId: string,
        nodeMeta: { previousNodeIds: string[] } | undefined,
        subgraphInfo?: { subgraphFlowId: string; parentExecuteFlowNodeId: string; subgraphDepth: number; executeFlowPreviousNodeIds?: string[] }
    ): string[] {
        const ownPreviousNodeIds = nodeMeta?.previousNodeIds || []

        // Helper to correct ExecuteFlow references to their last subgraph node
        const correctExecuteFlowReferences = (nodeIds: string[]): string[] => {
            return nodeIds.map(prevId => {
                const lastSubgraphNode = this.executeFlowToLastNode.get(prevId)
                return lastSubgraphNode || prevId
            })
        }

        // For subgraph nodes with empty previousNodeIds (first node in subgraph),
        // inherit the ExecuteFlow's previousNodeIds (also correcting any ExecuteFlow refs)
        if (subgraphInfo && ownPreviousNodeIds.length === 0 && subgraphInfo.executeFlowPreviousNodeIds) {
            return correctExecuteFlowReferences(subgraphInfo.executeFlowPreviousNodeIds)
        }

        // For parent nodes that come after an ExecuteFlow, check if we should
        // connect to the last subgraph node instead of the ExecuteFlow
        if (!subgraphInfo && ownPreviousNodeIds.length > 0) {
            return correctExecuteFlowReferences(ownPreviousNodeIds)
        }

        return ownPreviousNodeIds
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
