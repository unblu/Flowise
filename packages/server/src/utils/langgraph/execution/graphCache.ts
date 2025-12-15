import { CompiledStateGraph } from '@langchain/langgraph'
import { clearCheckpointerCache } from '../checkpointer'
import { SubgraphMetadata } from './types'
import logger from '../../../utils/logger'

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
        logger.debug(`[GraphCache] Cleared all graph caches`)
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
 * Cache subgraph metadata for a flow
 */
export function cacheSubgraphMetadata(chatflowId: string, metadata: SubgraphMetadata[]): void {
    subgraphMetadataCache.set(chatflowId, metadata)
    logger.debug(`[GraphCache] Cached subgraph metadata for ${chatflowId} (${metadata.length} subgraphs)`)
}
