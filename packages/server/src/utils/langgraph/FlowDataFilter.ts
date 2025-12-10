import { IReactFlowObject, IReactFlowNode, IReactFlowEdge } from '../../Interface'
import logger from '../logger'

/**
 * UI-only node names that should be filtered out from execution
 * These nodes are only for visual documentation/hints in the UI
 */
export const UI_ONLY_NODE_NAMES = ['stickyNoteAgentflow'] as const

/**
 * Filter configuration for flow data
 */
export interface FlowDataFilterConfig {
    /**
     * Additional node names to filter (beyond the default UI_ONLY_NODE_NAMES)
     */
    additionalNodeNames?: string[]

    /**
     * Whether to log filtering operations
     */
    enableLogging?: boolean
}

/**
 * Result of filtering operation
 */
export interface FilterResult {
    /**
     * Filtered flow data
     */
    flowData: IReactFlowObject

    /**
     * Number of nodes that were filtered out
     */
    filteredNodesCount: number

    /**
     * Number of edges that were filtered out
     */
    filteredEdgesCount: number

    /**
     * IDs of nodes that were filtered out
     */
    filteredNodeIds: string[]

    /**
     * IDs of UI-only nodes that were filtered
     */
    uiOnlyNodeIds: string[]

    /**
     * IDs of unreachable nodes that were filtered
     */
    unreachableNodeIds: string[]
}

/**
 * Utility class for filtering nodes from flow data
 *
 * This class filters:
 * - UI-only nodes (like StickyNote) meant for visual documentation
 * - Unreachable nodes (nodes with no incoming edges)
 *
 * Note: Unreachable nodes are always filtered because LangGraph's validate()
 * method throws an UnreachableNodeError if they are present.
 */
export class FlowDataFilter {
    private nodeNamesToFilter: Set<string>
    private enableLogging: boolean

    /**
     * Create a new FlowDataFilter
     * @param config Optional configuration
     */
    constructor(config?: FlowDataFilterConfig) {
        this.nodeNamesToFilter = new Set([
            ...UI_ONLY_NODE_NAMES,
            ...(config?.additionalNodeNames || [])
        ])
        this.enableLogging = config?.enableLogging ?? true
    }

    /**
     * Filter nodes from flow data
     *
     * This method:
     * 1. Identifies UI-only nodes to filter based on their name
     * 2. Identifies unreachable nodes (nodes with no incoming edges, except start node)
     * 3. Removes filtered nodes from the flow
     * 4. Removes any edges connected to filtered nodes
     *
     * @param flowData The flow data to filter
     * @returns FilterResult with filtered flow data and statistics
     */
    filterUIOnlyNodes(flowData: IReactFlowObject): FilterResult {
        const originalNodeCount = flowData.nodes.length
        const originalEdgeCount = flowData.edges.length

        // Step 1: Find UI-only node IDs
        const uiOnlyNodeIds = new Set<string>(
            flowData.nodes
                .filter((node) => this.nodeNamesToFilter.has(node.data.name))
                .map((node) => node.id)
        )

        // Step 2: Find unreachable nodes (always enabled)
        const unreachableNodeIds = new Set<string>()

        // Auto-detect start node(s): nodes with no incoming edges
        const nodeIdsWithIncomingEdges = new Set(flowData.edges.map((edge) => edge.target))
        const nodesWithoutIncomingEdges = flowData.nodes.filter((node) => !nodeIdsWithIncomingEdges.has(node.id))

        // Find actual start nodes by name pattern
        const startNodes = nodesWithoutIncomingEdges.filter((node) => node.data.name?.toLowerCase().includes('start'))

        // Determine which nodes without incoming edges are truly unreachable
        if (nodesWithoutIncomingEdges.length > 0) {
            if (startNodes.length > 0) {
                // We have explicit start nodes - mark all other nodes without incoming edges as unreachable
                for (const node of nodesWithoutIncomingEdges) {
                    if (!startNodes.some((startNode) => startNode.id === node.id)) {
                        unreachableNodeIds.add(node.id)
                    }
                }
            } else if (nodesWithoutIncomingEdges.length > 1) {
                // Multiple nodes without incoming edges and none look like start nodes
                // Keep the first one as implicit start, mark others as unreachable
                const [firstNode, ...otherNodes] = nodesWithoutIncomingEdges
                for (const node of otherNodes) {
                    unreachableNodeIds.add(node.id)
                }
            }
            // If there's exactly one node without incoming edges and it's not named "start",
            // it's still the implicit start node, so don't filter it
        }

        if (unreachableNodeIds.size > 0 && this.enableLogging) {
            logger.debug(
                `[FlowDataFilter] Filtering out ${unreachableNodeIds.size} unreachable node(s): ${Array.from(unreachableNodeIds).join(', ')}`
            )
        }

        // Combine all nodes to filter
        const allNodesToFilter = new Set([...uiOnlyNodeIds, ...unreachableNodeIds])

        if (allNodesToFilter.size === 0) {
            // No filtering needed
            return {
                flowData,
                filteredNodesCount: 0,
                filteredEdgesCount: 0,
                filteredNodeIds: [],
                uiOnlyNodeIds: [],
                unreachableNodeIds: []
            }
        }

        if (this.enableLogging && uiOnlyNodeIds.size > 0) {
            logger.debug(
                `[FlowDataFilter] Filtering out ${uiOnlyNodeIds.size} UI-only node(s): ${Array.from(uiOnlyNodeIds).join(', ')}`
            )
        }

        // Filter out nodes
        const filteredNodes = flowData.nodes.filter((node) => !allNodesToFilter.has(node.id))

        // Filter out edges connected to filtered nodes
        const filteredEdges = flowData.edges.filter(
            (edge) => !allNodesToFilter.has(edge.source) && !allNodesToFilter.has(edge.target)
        )

        const filteredNodesCount = originalNodeCount - filteredNodes.length
        const filteredEdgesCount = originalEdgeCount - filteredEdges.length

        if (this.enableLogging) {
            logger.debug(
                `[FlowDataFilter] Filtered ${filteredNodesCount} node(s) and ${filteredEdgesCount} edge(s) total`
            )
        }

        return {
            flowData: {
                nodes: filteredNodes,
                edges: filteredEdges,
                viewport: flowData.viewport
            },
            filteredNodesCount,
            filteredEdgesCount,
            filteredNodeIds: Array.from(allNodesToFilter),
            uiOnlyNodeIds: Array.from(uiOnlyNodeIds),
            unreachableNodeIds: Array.from(unreachableNodeIds)
        }
    }

    /**
     * Check if a node should be filtered
     * @param nodeName The name of the node
     * @returns true if the node should be filtered
     */
    shouldFilterNode(nodeName: string): boolean {
        return this.nodeNamesToFilter.has(nodeName)
    }

    /**
     * Get all node names that are configured to be filtered
     * @returns Array of node names to filter
     */
    getFilteredNodeNames(): string[] {
        return Array.from(this.nodeNamesToFilter)
    }
}
