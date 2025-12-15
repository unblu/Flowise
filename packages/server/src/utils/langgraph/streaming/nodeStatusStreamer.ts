import { RunnableConfig } from '@langchain/core/runnables'
import { IServerSideEventStreamer } from 'flowise-components'
import { IAgentflowExecutedData, ExecutionState, IReactFlowEdge } from '../../../Interface'
import { NodeMetadataMap } from '../execution/types'
import logger from '../../../utils/logger'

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
    private sseStreamer: IServerSideEventStreamer
    private chatId: string
    private nodeMetadataMap: NodeMetadataMap
    private executedData: IAgentflowExecutedData[] = []

    constructor(sseStreamer: IServerSideEventStreamer, chatId: string, nodeMetadataMap: NodeMetadataMap) {
        this.sseStreamer = sseStreamer
        this.chatId = chatId
        this.nodeMetadataMap = nodeMetadataMap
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
     */
    streamNodeStatus(nodeId: string, status: ExecutionState, nodeResult?: any, error?: string): void {
        // Skip internal LangGraph nodes (like __interrupt__)
        if (nodeId.startsWith('__')) {
            return
        }

        const nodeMeta = this.nodeMetadataMap[nodeId]
        // Use extractNodeTypeFromId as fallback for subgraph nodes not in metadata map
        const nodeLabel = nodeMeta?.label || extractNodeTypeFromId(nodeId)

        logger.debug(`[NodeStreamer] Streaming ${status} for node: ${nodeId}`)

        // Stream nextAgentFlow event (node status change)
        this.sseStreamer.streamNextAgentFlowEvent(this.chatId, {
            nodeId,
            nodeLabel,
            status,
            ...(error && { error })
        })

        // Update executed data array for terminal states
        if (status === 'FINISHED' || status === 'ERROR' || status === 'STOPPED') {
            // Filter out internal LangGraph state fields (starting with __) from nodeResult
            // These are used internally for variable resolution and should not be exposed to UI
            const filteredResult: Record<string, any> = {}
            if (nodeResult) {
                for (const [key, value] of Object.entries(nodeResult)) {
                    if (!key.startsWith('__')) {
                        filteredResult[key] = value
                    }
                }
            }

            // Spread the filtered nodeResult into data to preserve all fields (input, output, raw, state, etc.)
            const executedData: IAgentflowExecutedData = {
                nodeId,
                nodeLabel,
                data: {
                    id: nodeId,
                    name: nodeMeta?.name || extractNodeTypeFromId(nodeId),
                    ...filteredResult,
                    ...(error && { error })
                },
                previousNodeIds: nodeMeta?.previousNodeIds || [],
                status
            }
            this.executedData.push(executedData)

            // Stream agentFlowExecutedData event
            this.sseStreamer.streamAgentFlowExecutedDataEvent(this.chatId, this.executedData)
        }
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

            logger.debug(`[NodeStreamer] UI state restored for ${executedNodeIds.size} nodes`)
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

        // Stream each node as FINISHED
        for (const data of this.executedData) {
            this.sseStreamer.streamNextAgentFlowEvent(this.chatId, {
                nodeId: data.nodeId,
                nodeLabel: data.nodeLabel,
                status: 'FINISHED'
            })
        }

        // Stream the complete executed data array
        this.sseStreamer.streamAgentFlowExecutedDataEvent(this.chatId, this.executedData)
    }

    // =========================================================================
    // Basic SSE Event Streaming
    // =========================================================================

    /**
     * Stream start event - signals beginning of a new message
     */
    streamStart(): void {
        this.sseStreamer.streamStartEvent(this.chatId, '')
    }

    /**
     * Stream token event - for streaming text output
     */
    streamToken(token: string): void {
        this.sseStreamer.streamTokenEvent(this.chatId, token)
    }

    /**
     * Stream custom event
     */
    streamCustomEvent(eventType: string, data: any): void {
        this.sseStreamer.streamCustomEvent(this.chatId, eventType, data)
    }

    /**
     * Stream agent flow event (FINISHED, STOPPED, ERROR)
     * Signals the overall flow status
     */
    streamFlowEvent(status: 'FINISHED' | 'STOPPED' | 'ERROR'): void {
        this.sseStreamer.streamAgentFlowEvent(this.chatId, status)
    }

    /**
     * Stream action event (for HumanInput buttons/forms)
     */
    streamAction(action: any): void {
        this.sseStreamer.streamActionEvent(this.chatId, action)
    }

    /**
     * Stream end event - signals end of current message
     */
    streamEnd(): void {
        this.sseStreamer.streamEndEvent(this.chatId)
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
