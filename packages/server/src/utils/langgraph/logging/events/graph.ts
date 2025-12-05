/**
 * Graph Structure Events
 *
 * Logs graph topology, nodes, edges, and subgraph information
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent } from '../formatter'
import { LogContext, GraphStructureEvent, GraphSubgraphEvent } from '../types'

/**
 * Log the complete graph structure
 */
export function structure(
    nodes: Array<{ id: string; data: { type: string; name: string; label?: string } }>,
    edges: Array<{ source: string; target: string; sourceHandle?: string }>,
    conditionalNodeIds: string[],
    terminalNodeIds: string[],
    context?: LogContext
): void {
    if (!isEnabled('graph')) return

    const event: GraphStructureEvent = {
        ...createBaseEvent('graph', 'structure', context),
        data: {
            nodeCount: nodes.length,
            edgeCount: edges.length,
            nodes: nodes.map((n) => ({
                id: n.id,
                type: n.data.type,
                name: n.data.name
            })),
            edges: edges.map((e) => ({
                source: e.source,
                target: e.target,
                ...(e.sourceHandle && { sourceHandle: e.sourceHandle })
            })),
            conditionalNodes: conditionalNodeIds,
            terminalNodes: terminalNodeIds
        }
    }

    logEvent(event)
}

/**
 * Log subgraph embedding for ExecuteFlow nodes
 */
export function subgraph(
    parentFlowId: string,
    subflowId: string,
    subflowName: string,
    executeFlowNodeId: string,
    depth: number,
    context?: LogContext
): void {
    if (!isEnabled('graph')) return

    const event: GraphSubgraphEvent = {
        ...createBaseEvent('graph', 'subgraph', context),
        data: {
            parentFlowId,
            subflowId,
            subflowName,
            executeFlowNodeId,
            depth
        }
    }

    logEvent(event)
}

/**
 * Log graph build start
 */
export function buildStart(chatflowId: string, nodeCount: number, edgeCount: number, context?: LogContext): void {
    if (!isEnabled('graph')) return

    logEvent({
        ...createBaseEvent('graph', 'build_start', context),
        data: {
            chatflowId,
            nodeCount,
            edgeCount
        }
    })
}

/**
 * Log graph build complete
 */
export function buildComplete(chatflowId: string, durationMs: number, context?: LogContext): void {
    if (!isEnabled('graph')) return

    logEvent({
        ...createBaseEvent('graph', 'build_complete', context),
        data: {
            chatflowId,
            durationMs
        }
    })
}

export const graphEvents = {
    structure,
    subgraph,
    buildStart,
    buildComplete
}
