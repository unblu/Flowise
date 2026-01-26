/**
 * Edge builder for connecting nodes in agentflows
 */

/**
 * Creates an edge between two nodes.
 */
export function createEdge(
    sourceId: string,
    sourceHandle: string,
    targetId: string,
    edgeId: string
): object {
    return {
        source: sourceId,
        sourceHandle,
        target: targetId,
        targetHandle: targetId,
        type: 'agentFlow',
        id: edgeId
    }
}
