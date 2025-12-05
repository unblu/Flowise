/**
 * Execution Trace Events
 *
 * Logs node execution flow, start/complete/error events
 */

import { isEnabled } from '../config'
import { createBaseEvent, logEvent, preview, safeKeys, safeLength } from '../formatter'
import {
    LogContext,
    ExecNodeStartEvent,
    ExecNodeCompleteEvent,
    ExecNodeErrorEvent,
    ExecFlowStartEvent,
    ExecFlowCompleteEvent
} from '../types'

/**
 * Log node execution start
 */
export function nodeStart(
    nodeId: string,
    nodeType: string,
    nodeName: string,
    input: any,
    step?: number,
    totalSteps?: number,
    context?: LogContext
): void {
    if (!isEnabled('exec')) return

    const event: ExecNodeStartEvent = {
        ...createBaseEvent('exec', 'node_start', context),
        nodeId,
        data: {
            nodeType,
            nodeName,
            inputKeys: safeKeys(input),
            messagesCount: safeLength(input?.messages),
            ...(step !== undefined && { step }),
            ...(totalSteps !== undefined && { totalSteps })
        }
    }

    logEvent(event)
}

/**
 * Log node execution complete
 */
export function nodeComplete(
    nodeId: string,
    nodeType: string,
    nodeName: string,
    durationMs: number,
    result: any,
    context?: LogContext
): void {
    if (!isEnabled('exec')) return

    const event: ExecNodeCompleteEvent = {
        ...createBaseEvent('exec', 'node_complete', context),
        nodeId,
        data: {
            nodeType,
            nodeName,
            durationMs,
            outputKeys: safeKeys(result),
            outputPreview: preview(result?.output),
            success: true
        }
    }

    logEvent(event)
}

/**
 * Log node execution error
 */
export function nodeError(
    nodeId: string,
    nodeType: string,
    nodeName: string,
    error: Error,
    durationMs?: number,
    context?: LogContext
): void {
    if (!isEnabled('exec')) return

    const event: ExecNodeErrorEvent = {
        ...createBaseEvent('exec', 'node_error', context),
        nodeId,
        data: {
            nodeType,
            nodeName,
            error: error.message,
            stack: error.stack?.substring(0, 500),
            ...(durationMs !== undefined && { durationMs })
        }
    }

    logEvent(event)
}

/**
 * Log flow execution start
 */
export function flowStart(question: string, isResume: boolean, streaming: boolean, context?: LogContext): void {
    if (!isEnabled('exec')) return

    const event: ExecFlowStartEvent = {
        ...createBaseEvent('exec', 'flow_start', context),
        data: {
            question: preview(question, 500),
            isResume,
            streaming
        }
    }

    logEvent(event)
}

/**
 * Log flow execution complete
 */
export function flowComplete(
    totalDurationMs: number,
    nodesExecuted: number,
    success: boolean,
    output: any,
    context?: LogContext
): void {
    if (!isEnabled('exec')) return

    const event: ExecFlowCompleteEvent = {
        ...createBaseEvent('exec', 'flow_complete', context),
        data: {
            totalDurationMs,
            nodesExecuted,
            success,
            outputPreview: preview(output)
        }
    }

    logEvent(event)
}

/**
 * Log streaming chunk received
 */
export function streamChunk(nodeId: string, chunkType: string, context?: LogContext): void {
    if (!isEnabled('exec')) return

    logEvent({
        ...createBaseEvent('exec', 'stream_chunk', context),
        nodeId,
        data: {
            chunkType
        }
    })
}

export const execEvents = {
    nodeStart,
    nodeComplete,
    nodeError,
    flowStart,
    flowComplete,
    streamChunk
}
