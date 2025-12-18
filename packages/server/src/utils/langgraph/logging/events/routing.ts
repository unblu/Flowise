/**
 * Routing Decision Events
 *
 * Logs conditional routing and loop decisions
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent } from '../formatter'
import { LogContext, RoutingConditionEvent, RoutingLoopEvent } from '../types'

/**
 * Log condition evaluation result
 */
export function conditionEvaluated(
    nodeId: string,
    nodeType: string,
    conditions: Array<{ type: string; isFulfilled: boolean }>,
    matchedIndex: number,
    nextNodeId: string,
    context?: LogContext
): void {
    if (!isEnabled('routing')) return

    const matchedCondition = conditions[matchedIndex]

    const event: RoutingConditionEvent = {
        ...createBaseEvent('routing', 'condition_evaluated', context),
        nodeId,
        data: {
            nodeType,
            conditions,
            matchedIndex,
            matchedType: matchedCondition?.type || 'unknown',
            nextNodeId
        }
    }

    logEvent(event)
}

/**
 * Log loop iteration
 */
export function loopIteration(
    nodeId: string,
    currentIteration: number,
    maxIterations: number,
    continueLoop: boolean,
    targetNodeId?: string,
    context?: LogContext
): void {
    if (!isEnabled('routing')) return

    const event: RoutingLoopEvent = {
        ...createBaseEvent('routing', 'loop_iteration', context),
        nodeId,
        data: {
            currentIteration,
            maxIterations,
            continueLoop,
            ...(targetNodeId && { targetNodeId })
        }
    }

    logEvent(event)
}

/**
 * Log edge traversal (which path was taken)
 */
export function edgeTraversal(sourceNodeId: string, targetNodeId: string, edgeType: 'regular' | 'conditional', context?: LogContext): void {
    if (!isEnabled('routing')) return

    logEvent({
        ...createBaseEvent('routing', 'edge_traversal', context),
        data: {
            sourceNodeId,
            targetNodeId,
            edgeType
        }
    })
}

/**
 * Log path map for conditional node
 */
export function pathMap(nodeId: string, paths: Record<string, string>, context?: LogContext): void {
    if (!isEnabled('routing')) return

    logEvent({
        ...createBaseEvent('routing', 'path_map', context),
        nodeId,
        data: {
            pathCount: Object.keys(paths).length,
            paths
        }
    })
}

export const routingEvents = {
    conditionEvaluated,
    loopIteration,
    edgeTraversal,
    pathMap
}
