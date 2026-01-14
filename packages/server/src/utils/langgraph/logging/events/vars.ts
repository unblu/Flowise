/**
 * Variable Resolution Events
 *
 * Logs template variable resolution {{ nodeId }} -> value
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent, preview } from '../formatter'
import { LogContext, VarsResolveEvent, VarsUnresolvedEvent } from '../types'

/**
 * Log successful variable resolution
 */
export function resolved(
    nodeId: string,
    variable: string,
    sourceNodeId: string,
    resolvedValue: any,
    inputField: string,
    path?: string,
    context?: LogContext
): void {
    if (!isEnabled('vars')) return

    const event: VarsResolveEvent = {
        ...createBaseEvent('vars', 'resolve', context),
        nodeId,
        data: {
            variable,
            sourceNodeId,
            ...(path && { path }),
            resolvedPreview: preview(resolvedValue),
            inputField
        }
    }

    logEvent(event)
}

/**
 * Log unresolved variable (not found)
 */
export function unresolved(
    nodeId: string,
    variable: string,
    reason: string,
    availableNodes: string[],
    context?: LogContext
): void {
    if (!isEnabled('vars')) return

    const event: VarsUnresolvedEvent = {
        ...createBaseEvent('vars', 'unresolved', context),
        nodeId,
        data: {
            variable,
            reason,
            availableNodes
        }
    }

    logEvent(event)
}

/**
 * Log variable resolution start for a node
 */
export function resolveStart(nodeId: string, inputFields: string[], variableCount: number, context?: LogContext): void {
    if (!isEnabled('vars')) return

    logEvent({
        ...createBaseEvent('vars', 'resolve_start', context),
        nodeId,
        data: {
            inputFields,
            variableCount
        }
    })
}

/**
 * Log variable resolution complete for a node
 */
export function resolveComplete(nodeId: string, resolvedCount: number, unresolvedCount: number, context?: LogContext): void {
    if (!isEnabled('vars')) return

    logEvent({
        ...createBaseEvent('vars', 'resolve_complete', context),
        nodeId,
        data: {
            resolvedCount,
            unresolvedCount,
            success: unresolvedCount === 0
        }
    })
}

/**
 * Log input before/after variable resolution
 */
export function inputTransform(nodeId: string, fieldName: string, before: string, after: string, context?: LogContext): void {
    if (!isEnabled('vars')) return

    logEvent({
        ...createBaseEvent('vars', 'input_transform', context),
        nodeId,
        data: {
            fieldName,
            before: preview(before),
            after: preview(after),
            changed: before !== after
        }
    })
}

export const varsEvents = {
    resolved,
    unresolved,
    resolveStart,
    resolveComplete,
    inputTransform
}
