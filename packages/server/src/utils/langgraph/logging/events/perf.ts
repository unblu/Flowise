/**
 * Performance Events
 *
 * Logs timing metrics and performance summaries
 */

import { isEnabled, classifyPerformance } from '../config'
import { createBaseEvent, logEvent } from '../formatter'
import { LogContext, PerfNodeEvent, PerfFlowSummaryEvent } from '../types'

/**
 * Log node execution timing
 */
export function nodeTiming(nodeId: string, nodeType: string, durationMs: number, context?: LogContext): void {
    if (!isEnabled('perf')) return

    const event: PerfNodeEvent = {
        ...createBaseEvent('perf', 'node_timing', context),
        nodeId,
        data: {
            nodeType,
            durationMs,
            category: classifyPerformance(durationMs)
        }
    }

    logEvent(event)
}

/**
 * Log flow execution summary with all timings
 */
export function flowSummary(
    totalDurationMs: number,
    nodeTimings: Array<{ nodeId: string; nodeType: string; durationMs: number }>,
    context?: LogContext
): void {
    if (!isEnabled('perf')) return

    // Find slowest node
    const sorted = [...nodeTimings].sort((a, b) => b.durationMs - a.durationMs)
    const slowest = sorted[0] || { nodeId: 'none', durationMs: 0 }

    // Calculate average
    const totalNodeTime = nodeTimings.reduce((sum, n) => sum + n.durationMs, 0)
    const averageNodeMs = nodeTimings.length > 0 ? Math.round(totalNodeTime / nodeTimings.length) : 0

    const event: PerfFlowSummaryEvent = {
        ...createBaseEvent('perf', 'flow_summary', context),
        data: {
            totalDurationMs,
            nodeTimings: nodeTimings.map((n) => ({
                nodeId: n.nodeId,
                nodeType: n.nodeType,
                durationMs: n.durationMs
            })),
            slowestNode: {
                nodeId: slowest.nodeId,
                durationMs: slowest.durationMs
            },
            averageNodeMs
        }
    }

    logEvent(event)
}

/**
 * Log slow node warning
 */
export function slowNodeWarning(nodeId: string, nodeType: string, durationMs: number, thresholdMs: number, context?: LogContext): void {
    if (!isEnabled('perf')) return

    logEvent({
        ...createBaseEvent('perf', 'slow_node_warning', context),
        nodeId,
        data: {
            nodeType,
            durationMs,
            thresholdMs,
            exceededBy: durationMs - thresholdMs
        }
    })
}

/**
 * Log graph compilation timing
 */
export function graphCompilation(chatflowId: string, durationMs: number, cached: boolean, context?: LogContext): void {
    if (!isEnabled('perf')) return

    logEvent({
        ...createBaseEvent('perf', 'graph_compilation', context),
        data: {
            chatflowId,
            durationMs,
            cached
        }
    })
}

/**
 * Log checkpoint operation timing
 */
export function checkpointTiming(operation: 'save' | 'restore', durationMs: number, context?: LogContext): void {
    if (!isEnabled('perf')) return

    logEvent({
        ...createBaseEvent('perf', 'checkpoint_timing', context),
        data: {
            operation,
            durationMs
        }
    })
}

/**
 * Log LLM call timing (if identifiable)
 */
export function llmTiming(nodeId: string, model: string, durationMs: number, tokenCount?: number, context?: LogContext): void {
    if (!isEnabled('perf')) return

    logEvent({
        ...createBaseEvent('perf', 'llm_timing', context),
        nodeId,
        data: {
            model,
            durationMs,
            ...(tokenCount !== undefined && { tokenCount }),
            category: classifyPerformance(durationMs)
        }
    })
}

export const perfEvents = {
    nodeTiming,
    flowSummary,
    slowNodeWarning,
    graphCompilation,
    checkpointTiming,
    llmTiming
}
