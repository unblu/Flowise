/**
 * Utilities for parsing and building prefixed node IDs in flattened graphs.
 *
 * When ExecuteFlow nodes are expanded (flattened) into the parent graph,
 * their child node IDs are prefixed with the ExecuteFlow node ID to maintain
 * unique identifiers and enable tracking of subgraph relationships.
 *
 * Format: {executeFlowNodeId}${originalNodeId}
 * Nested: {executeFlow_0}${executeFlow_1}${nodeId}
 *
 * Examples:
 * - executeFlow_0$startAgentflow_0 (depth 1)
 * - executeFlow_0$executeFlow_1$llmAgentflow_0 (depth 2)
 *
 * Note: We use '$' as separator because ':' is reserved by LangGraph.
 */

/**
 * Separator used to delimit ExecuteFlow prefixes in node IDs
 * Note: Cannot use ':' as it's reserved by LangGraph
 */
export const NODE_ID_SEPARATOR = '$'

/**
 * Result of parsing a potentially prefixed node ID
 */
export interface ParsedNodeId {
    /** The original node ID without any prefixes */
    originalId: string
    /** The nesting depth (0 = parent flow, 1 = first level subflow, etc.) */
    depth: number
    /** Array of ExecuteFlow node IDs forming the path to this node */
    executeFlowPath: string[]
    /** Whether this node is from a subgraph (depth > 0) */
    isSubgraphNode: boolean
}

/**
 * Parse a node ID to extract subgraph information.
 *
 * Flattened node IDs use colons to separate ExecuteFlow prefixes from the
 * original node ID. This function parses these IDs to extract:
 * - The original node ID (last segment)
 * - The depth (number of ExecuteFlow prefixes)
 * - The path of ExecuteFlow node IDs
 *
 * @param nodeId - The node ID to parse (may or may not be prefixed)
 * @returns ParsedNodeId with extracted information
 *
 * @example
 * parseNodeId('llmAgentflow_0')
 * // { originalId: 'llmAgentflow_0', depth: 0, executeFlowPath: [], isSubgraphNode: false }
 *
 * parseNodeId('executeFlow_0$llmAgentflow_0')
 * // { originalId: 'llmAgentflow_0', depth: 1, executeFlowPath: ['executeFlow_0'], isSubgraphNode: true }
 *
 * parseNodeId('executeFlow_0$executeFlow_1$directReply_0')
 * // { originalId: 'directReply_0', depth: 2, executeFlowPath: ['executeFlow_0', 'executeFlow_1'], isSubgraphNode: true }
 */
export function parseNodeId(nodeId: string): ParsedNodeId {
    const parts = nodeId.split(NODE_ID_SEPARATOR)

    if (parts.length === 1) {
        // No prefix - this is a node in the parent flow
        return {
            originalId: nodeId,
            depth: 0,
            executeFlowPath: [],
            isSubgraphNode: false
        }
    }

    // Last part is the original node ID, all other parts are ExecuteFlow prefixes
    const originalId = parts[parts.length - 1]
    const executeFlowPath = parts.slice(0, -1)

    return {
        originalId,
        depth: executeFlowPath.length,
        executeFlowPath,
        isSubgraphNode: true
    }
}

/**
 * Build a prefixed node ID by prepending an ExecuteFlow node ID.
 *
 * @param prefix - The ExecuteFlow node ID to prepend
 * @param nodeId - The node ID to prefix (may already have prefixes)
 * @returns The prefixed node ID
 *
 * @example
 * buildPrefixedId('executeFlow_0', 'llmAgentflow_0')
 * // 'executeFlow_0$llmAgentflow_0'
 *
 * buildPrefixedId('executeFlow_0', 'executeFlow_1$directReply_0')
 * // 'executeFlow_0$executeFlow_1$directReply_0'
 */
export function buildPrefixedId(prefix: string, nodeId: string): string {
    return `${prefix}${NODE_ID_SEPARATOR}${nodeId}`
}

/**
 * Get the immediate parent ExecuteFlow node ID from a prefixed node ID.
 *
 * @param nodeId - The prefixed node ID
 * @returns The immediate parent ExecuteFlow node ID, or undefined if not in a subgraph
 *
 * @example
 * getParentExecuteFlowNodeId('executeFlow_0$llmAgentflow_0')
 * // 'executeFlow_0'
 *
 * getParentExecuteFlowNodeId('executeFlow_0$executeFlow_1$directReply_0')
 * // 'executeFlow_1'  (the immediate parent, not the root)
 *
 * getParentExecuteFlowNodeId('llmAgentflow_0')
 * // undefined (not in a subgraph)
 */
export function getParentExecuteFlowNodeId(nodeId: string): string | undefined {
    const parsed = parseNodeId(nodeId)
    if (parsed.executeFlowPath.length === 0) {
        return undefined
    }
    return parsed.executeFlowPath[parsed.executeFlowPath.length - 1]
}

/**
 * Check if a node ID represents a node in a subgraph.
 *
 * @param nodeId - The node ID to check
 * @returns true if the node is in a subgraph (has ExecuteFlow prefixes)
 */
export function isSubgraphNodeId(nodeId: string): boolean {
    return nodeId.includes(NODE_ID_SEPARATOR)
}

/**
 * Get the full prefixed path for a subgraph node.
 * This is the nodeId without the original node ID suffix.
 *
 * @param nodeId - The prefixed node ID
 * @returns The prefix path (empty string if not in a subgraph)
 *
 * @example
 * getPrefixPath('executeFlow_0$executeFlow_1$directReply_0')
 * // 'executeFlow_0$executeFlow_1'
 *
 * getPrefixPath('llmAgentflow_0')
 * // ''
 */
export function getPrefixPath(nodeId: string): string {
    const parsed = parseNodeId(nodeId)
    return parsed.executeFlowPath.join(NODE_ID_SEPARATOR)
}

/**
 * Remove all prefixes from a node ID to get the original ID.
 *
 * @param nodeId - The potentially prefixed node ID
 * @returns The original node ID without prefixes
 */
export function stripPrefixes(nodeId: string): string {
    return parseNodeId(nodeId).originalId
}
