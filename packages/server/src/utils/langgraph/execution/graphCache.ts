import { CompiledStateGraph } from '@langchain/langgraph'
import { clearCheckpointerCache } from '../checkpointer'
import { SubgraphMetadata } from './types'
import { ThreadIdOptions } from '../state/statePersistence'
import logger from '../../../utils/logger'

// Re-export ThreadIdOptions for convenience
export type { ThreadIdOptions } from '../state/statePersistence'

/**
 * Global threadId cache - maps chatId to threadId for interrupted executions
 * This allows resume requests to use the same threadId as the interrupted execution
 * Key: chatId, Value: threadId
 */
const interruptedThreadCache: Map<string, string> = new Map()

/**
 * Global compiled graph cache - persists across executor instances
 * Key: chatflowId, Value: CompiledStateGraph
 *
 * This cache stores the COMPILED graph (after .compile()) to avoid
 * re-compiling on every request. The compiled graph includes:
 * - Node functions
 * - Edge definitions
 * - Checkpointer reference
 *
 * Thread isolation is handled via thread_id in the config, not in the graph itself.
 */
const compiledGraphCache: Map<string, CompiledStateGraph<any, any, any, any, any, any, any>> = new Map()

/**
 * Global subgraph metadata cache - stores metadata for ExecuteFlow subgraphs
 * Key: chatflowId, Value: SubgraphMetadata[]
 *
 * This cache stores metadata about all subgraphs (including nested) for a flow.
 * Used by NodeStatusStreamer to properly annotate streaming events for subgraph nodes.
 */
const subgraphMetadataCache: Map<string, SubgraphMetadata[]> = new Map()

/**
 * Subflow dependency cache - tracks which parent flows use which subflows
 * Key: subflowId, Value: Set of parentFlowIds that depend on it
 *
 * When a subflow is updated, all parent flows that use it must have their
 * compiled graph cache invalidated so they pick up the changes.
 */
const subflowDependencyCache: Map<string, Set<string>> = new Map()

// =============================================================================
// Thread ID Cache (for interrupt/resume)
// =============================================================================

/**
 * Get the cached threadId for a chatId (used for resume)
 */
export function getCachedThreadId(chatId: string): string | undefined {
    return interruptedThreadCache.get(chatId)
}

/**
 * Cache a threadId for a chatId (used when interrupt occurs)
 */
export function cacheThreadId(chatId: string, threadId: string): void {
    interruptedThreadCache.set(chatId, threadId)
    logger.debug(`[GraphCache] Cached threadId for chatId ${chatId}`)
}

/**
 * Remove a cached threadId (used after resume)
 */
export function removeCachedThreadId(chatId: string): void {
    interruptedThreadCache.delete(chatId)
}

// =============================================================================
// Compiled Graph Cache
// =============================================================================

/**
 * Get a cached compiled graph
 */
export function getCachedGraph(chatflowId: string): CompiledStateGraph<any, any, any, any, any, any, any> | undefined {
    return compiledGraphCache.get(chatflowId)
}

/**
 * Cache a compiled graph
 */
export function cacheGraph(chatflowId: string, graph: CompiledStateGraph<any, any, any, any, any, any, any>): void {
    compiledGraphCache.set(chatflowId, graph)
    logger.debug(`[GraphCache] Cached compiled graph for ${chatflowId}`)
}

/**
 * Check if a graph is cached
 */
export function hasGraphCached(chatflowId: string): boolean {
    return compiledGraphCache.has(chatflowId)
}

/**
 * Clear the compiled graph cache and optionally the checkpointer cache
 * Note: For cache invalidation when a chatflow is updated, use clearGraphCacheWithDependents()
 * to also invalidate parent flows that depend on the updated flow.
 */
export function clearGraphCache(chatflowId?: string, includeCheckpointer: boolean = false): void {
    if (chatflowId) {
        compiledGraphCache.delete(chatflowId)
        subgraphMetadataCache.delete(chatflowId)
        logger.debug(`[GraphCache] Cleared graph cache for ${chatflowId}`)
        if (includeCheckpointer) {
            clearCheckpointerCache(chatflowId)
        }
    } else {
        compiledGraphCache.clear()
        subgraphMetadataCache.clear()
        subflowDependencyCache.clear()
        logger.debug(`[GraphCache] Cleared all graph caches and dependencies`)
        if (includeCheckpointer) {
            clearCheckpointerCache()
        }
    }
}

// =============================================================================
// Subgraph Metadata Cache
// =============================================================================

/**
 * Get cached subgraph metadata for a flow
 */
export function getCachedSubgraphMetadata(chatflowId: string): SubgraphMetadata[] | undefined {
    return subgraphMetadataCache.get(chatflowId)
}

/**
 * Cache subgraph metadata for a flow and register dependencies
 */
export function cacheSubgraphMetadata(chatflowId: string, metadata: SubgraphMetadata[]): void {
    subgraphMetadataCache.set(chatflowId, metadata)
    // Also register dependencies so we can invalidate parent when subflow changes
    registerSubflowDependencies(chatflowId, metadata)
    logger.debug(`[GraphCache] Cached subgraph metadata for ${chatflowId} (${metadata.length} subgraphs)`)
}

// =============================================================================
// Subflow Dependency Tracking
// =============================================================================

/**
 * Register dependencies between a parent flow and its subflows
 * This allows us to invalidate the parent cache when a subflow changes
 *
 * @param parentFlowId - The ID of the parent flow
 * @param subgraphMetadata - Metadata about all subgraphs in the parent flow
 */
export function registerSubflowDependencies(parentFlowId: string, subgraphMetadata: SubgraphMetadata[]): void {
    if (!subgraphMetadata?.length) {
        return
    }

    for (const metadata of subgraphMetadata) {
        const subflowId = metadata.subgraphFlowId
        if (!subflowId) continue

        // Get or create the set of parents for this subflow
        const parents = subflowDependencyCache.get(subflowId) ?? new Set<string>()
        if (!subflowDependencyCache.has(subflowId)) {
            subflowDependencyCache.set(subflowId, parents)
        }
        parents.add(parentFlowId)

        logger.debug(`[GraphCache] Registered dependency: ${parentFlowId} depends on subflow ${subflowId}`)
    }
}

/**
 * Get all parent flow IDs that depend on a given subflow
 *
 * @param subflowId - The ID of the subflow
 * @returns Set of parent flow IDs, or empty set if none
 */
export function getParentFlowIds(subflowId: string): Set<string> {
    return subflowDependencyCache.get(subflowId) || new Set()
}

/**
 * Clear the graph cache for a flow AND all parent flows that depend on it
 * This should be called when a chatflow is updated to ensure all dependent
 * parent flows get recompiled with the new subflow version.
 *
 * @param chatflowId - The ID of the flow that was updated
 * @param includeCheckpointer - Whether to also clear the checkpointer cache
 */
export function clearGraphCacheWithDependents(chatflowId: string, includeCheckpointer: boolean = false): void {
    const parentFlowIds = getParentFlowIds(chatflowId)

    logger.info(`[GraphCache] Clearing cache for ${chatflowId}, parents: [${[...parentFlowIds].join(', ')}]`)

    // Clear this flow's cache
    clearGraphCache(chatflowId, includeCheckpointer)

    // Clear parent flow caches (they embed this subflow)
    for (const parentId of parentFlowIds) {
        logger.info(`[GraphCache] Clearing parent ${parentId}`)
        clearGraphCache(parentId, includeCheckpointer)
    }

    // Remove dependency entry
    subflowDependencyCache.delete(chatflowId)
}

/**
 * Remove a parent flow from all dependency sets
 * Called when a parent flow is deleted
 *
 * @param parentFlowId - The ID of the parent flow to remove
 */
export function removeParentFromDependencies(parentFlowId: string): void {
    // Remove this parent from all subflow dependency sets
    for (const [subflowId, parents] of subflowDependencyCache) {
        parents.delete(parentFlowId)
        // Clean up empty sets
        if (parents.size === 0) {
            subflowDependencyCache.delete(subflowId)
        }
    }
    logger.debug(`[GraphCache] Removed parent ${parentFlowId} from all dependency sets`)
}

/**
 * Clear all dependency tracking data
 * Called when clearing all caches
 */
export function clearAllDependencies(): void {
    subflowDependencyCache.clear()
    logger.debug(`[GraphCache] Cleared all dependency tracking data`)
}

// =============================================================================
// Thread ID Resolution
// =============================================================================

/**
 * Resolve the threadId based on execution context
 *
 * Thread ID resolution strategy:
 * 1. For resume (humanInput): use cached threadId from interrupted execution
 * 2. For persistent state (startPersistState=true): use sessionId as stable threadId
 * 3. Default: generate unique threadId per execution
 *
 * @param options - Thread ID resolution options
 * @returns The resolved threadId
 */
export function resolveThreadId(options: ThreadIdOptions): string {
    const { chatId, executionId, humanInput, providedThreadId, sessionId, startPersistState } = options

    if (humanInput) {
        // Resume: Look up the threadId from the interrupted execution
        const cachedThreadId = getCachedThreadId(chatId)
        if (cachedThreadId) {
            removeCachedThreadId(chatId)
            logger.debug(`[GraphCache] Resolved threadId from cache for resume: ${cachedThreadId}`)
            return cachedThreadId
        }
        // Fallback for resume without cached threadId
        logger.debug(`[GraphCache] No cached threadId for resume, using fallback: ${providedThreadId || chatId}`)
        return providedThreadId || chatId
    }

    // Persistent state: use sessionId as stable threadId
    // This ensures the same checkpoint is used across multiple executions with the same sessionId
    if (startPersistState && sessionId) {
        const persistentThreadId = `persist:${sessionId}`
        logger.debug(`[GraphCache] Using persistent threadId: ${persistentThreadId}`)
        return persistentThreadId
    }

    // Default: unique threadId per execution (no state persistence between executions)
    const uniqueThreadId = `${chatId}-${executionId}`
    logger.debug(`[GraphCache] Using unique threadId: ${uniqueThreadId}`)
    return uniqueThreadId
}
