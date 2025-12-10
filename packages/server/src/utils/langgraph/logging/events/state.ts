/**
 * State Snapshot Events
 *
 * Logs state changes during graph execution
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent, sanitizeState, safeKeys, safeLength, preview } from '../formatter'
import { LogContext, StateSnapshotEvent, StateChangeEvent } from '../types'

/**
 * Log a full state snapshot
 */
export function snapshot(label: string, state: any, nodeId?: string, context?: LogContext): void {
    if (!isEnabled('state')) return

    const sanitized = sanitizeState(state)

    const event: StateSnapshotEvent = {
        ...createBaseEvent('state', 'snapshot', context),
        ...(nodeId && { nodeId }),
        data: {
            label,
            messagesCount: safeLength(state?.messages),
            stateKeys: safeKeys(state?.state),
            nodeOutputsKeys: safeKeys(state?.__nodeOutputs),
            ...(state?.__userInput && { userInput: preview(state.__userInput) }),
            ...(state?.output && { output: preview(state.output) }),
            ...(state?.state && Object.keys(state.state).length > 0 && { state: sanitized.state })
        }
    }

    logEvent(event)
}

/**
 * Log state change after node execution
 */
export function change(
    nodeId: string,
    beforeState: any,
    afterState: any,
    context?: LogContext
): void {
    if (!isEnabled('state')) return

    // Determine what changed
    const changedKeys: string[] = []

    if (safeLength(afterState?.messages) !== safeLength(beforeState?.messages)) {
        changedKeys.push('messages')
    }
    if (JSON.stringify(afterState?.state) !== JSON.stringify(beforeState?.state)) {
        changedKeys.push('state')
    }
    if (afterState?.output !== beforeState?.output) {
        changedKeys.push('output')
    }

    const event: StateChangeEvent = {
        ...createBaseEvent('state', 'change', context),
        nodeId,
        data: {
            changedKeys,
            newMessagesCount: safeLength(afterState?.messages),
            ...(afterState?.output && { outputPreview: preview(afterState.output) })
        }
    }

    logEvent(event)
}

/**
 * Log initial state at flow start
 */
export function initial(question: string, state: any, context?: LogContext): void {
    if (!isEnabled('state')) return

    logEvent({
        ...createBaseEvent('state', 'initial', context),
        data: {
            question: preview(question),
            messagesCount: safeLength(state?.messages),
            stateKeys: safeKeys(state?.state),
            hasNodeOutputs: safeKeys(state?.__nodeOutputs).length > 0
        }
    })
}

/**
 * Log final state at flow end
 */
export function final(state: any, context?: LogContext): void {
    if (!isEnabled('state')) return

    const sanitized = sanitizeState(state)

    logEvent({
        ...createBaseEvent('state', 'final', context),
        data: {
            messagesCount: safeLength(state?.messages),
            stateKeys: safeKeys(state?.state),
            nodeOutputsKeys: safeKeys(state?.__nodeOutputs),
            outputPreview: preview(state?.output),
            state: sanitized.state
        }
    })
}

/**
 * Log node outputs map (what each node produced)
 */
export function nodeOutputs(outputs: Record<string, any>, context?: LogContext): void {
    if (!isEnabled('state')) return

    const summary: Record<string, string> = {}
    for (const [nodeId, output] of Object.entries(outputs)) {
        summary[nodeId] = preview(output?.output || output)
    }

    logEvent({
        ...createBaseEvent('state', 'node_outputs', context),
        data: {
            nodeCount: Object.keys(outputs).length,
            outputs: summary
        }
    })
}

export const stateEvents = {
    snapshot,
    change,
    initial,
    final,
    nodeOutputs
}
