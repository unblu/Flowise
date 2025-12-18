import { BaseMessage } from '@langchain/core/messages'

/**
 * Custom reducers for state channel merging
 */

/**
 * Appends new messages to chat history, optionally with deduplication
 */
export function chatHistoryReducer(prev: BaseMessage[], next: BaseMessage[]): BaseMessage[] {
    if (!next || next.length === 0) return prev
    if (!prev || prev.length === 0) return next

    // Simple append for now - could add deduplication logic if needed
    return [...prev, ...next]
}

/**
 * Merges state objects deeply, preserving nested keys
 */
export function deepMergeState(prev: Record<string, any>, next: Record<string, any>): Record<string, any> {
    if (!next) return prev
    if (!prev) return next

    const result = { ...prev }

    for (const key in next) {
        if (next[key] !== undefined) {
            if (typeof next[key] === 'object' && !Array.isArray(next[key]) && next[key] !== null && typeof result[key] === 'object' && !Array.isArray(result[key]) && result[key] !== null) {
                // Recursively merge nested objects
                result[key] = deepMergeState(result[key], next[key])
            } else {
                // Replace value
                result[key] = next[key]
            }
        }
    }

    return result
}

/**
 * Increments loop counter for a specific node
 */
export function incrementLoopCounter(nodeId: string, counters: Record<string, number>): Record<string, number> {
    return {
        ...counters,
        [nodeId]: (counters[nodeId] || 0) + 1
    }
}

/**
 * Resets loop counter for a specific node
 */
export function resetLoopCounter(nodeId: string, counters: Record<string, number>): Record<string, number> {
    const newCounters = { ...counters }
    delete newCounters[nodeId]
    return newCounters
}

/**
 * Gets current loop count for a node
 */
export function getLoopCount(nodeId: string, counters: Record<string, number>): number {
    return counters[nodeId] || 0
}
