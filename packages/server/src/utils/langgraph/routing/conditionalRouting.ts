import { END } from '@langchain/langgraph'
import { AgentStateType } from '../state/annotation'
import logger from '../../../utils/logger'

/**
 * Creates a routing function for conditional edges in LangGraph
 *
 * The routing function examines the state.output to determine which path to take.
 * It looks for:
 * 1. output.matchedIndex - direct index from ConditionAgent
 * 2. output.conditions array - finds the first fulfilled condition
 *
 * @param pathMap - Maps output index (as string) to target node ID
 * @param conditionNodeId - The ID of the condition node (for logging)
 * @returns A function that returns the target node ID based on state
 */
export function createRoutingFunction(
    pathMap: Record<string, string>,
    conditionNodeId: string
): (state: AgentStateType) => string {
    return (state: AgentStateType): string => {
        logger.debug(`[LangGraph] Routing from condition node: ${conditionNodeId}`)

        // Get the matched index from the condition agent's output
        const output = state.output
        let matchedIndex = -1

        if (output && typeof output === 'object') {
            // Check for matchedIndex in the output
            if (typeof output.matchedIndex === 'number') {
                matchedIndex = output.matchedIndex
            } else if (Array.isArray(output.conditions)) {
                // Find the fulfilled condition
                matchedIndex = output.conditions.findIndex((c: any) => c.isFulfilled === true)
            }
        }

        // If no match found or index is -1, use the last output (typically "Else")
        const targetIndex = matchedIndex >= 0 ? String(matchedIndex) : String(Object.keys(pathMap).length - 1)
        const targetNode = pathMap[targetIndex]

        if (!targetNode) {
            // Fallback to first available target
            const firstTarget = Object.values(pathMap)[0]
            logger.warn(`[LangGraph] No target for index ${targetIndex}, falling back to ${firstTarget}`)
            return firstTarget
        }

        logger.debug(`[LangGraph] Routing to: ${targetNode} (index: ${targetIndex})`)
        return targetNode
    }
}

/**
 * Creates a routing function specifically for Loop nodes
 *
 * Loop nodes work differently from condition nodes:
 * - They have a dynamic target (output.nodeID) that can be any previous node
 * - They track loop counts and have a maximum iteration limit
 * - When max iterations reached, they route to END
 *
 * @param loopNodeId - The ID of the loop node
 * @param defaultTarget - The default target from the edge (used as fallback)
 * @returns A function that returns either the loop target or END
 */
export function createLoopRoutingFunction(
    loopNodeId: string,
    defaultTarget: string
): (state: AgentStateType) => string {
    return (state: AgentStateType): string => {
        logger.debug(`[LangGraph] Loop routing from node: ${loopNodeId}`)

        const output = state.output
        const loopCounters = (state as any).__loopCounters || {}

        // Get the current loop count for this node
        const currentCount = loopCounters[loopNodeId] || 0

        // Get loop configuration from output
        const targetNodeId = output?.nodeID
        const maxLoopCount = output?.maxLoopCount || 5

        logger.debug(`[LangGraph] Loop ${loopNodeId}: count=${currentCount}, max=${maxLoopCount}, target=${targetNodeId}`)

        // Check if we've exceeded the max loop count
        // Note: The Loop node increments the counter, so we check if we're at or above max
        if (currentCount >= maxLoopCount) {
            logger.info(`[LangGraph] Loop ${loopNodeId}: Max iterations (${maxLoopCount}) reached, routing to END`)
            return END
        }

        // Route to the target node specified in output
        if (targetNodeId) {
            logger.debug(`[LangGraph] Loop ${loopNodeId}: Routing to ${targetNodeId}`)
            return targetNodeId
        }

        // Fallback to default target from edge
        logger.warn(`[LangGraph] Loop ${loopNodeId}: No target in output, using default ${defaultTarget}`)
        return defaultTarget
    }
}

/**
 * Builds a path map from edges for conditional routing
 *
 * @param outgoingEdges - Array of edges from the condition node
 * @returns A map of output index to target node ID
 */
export function buildPathMap(outgoingEdges: Array<{ sourceHandle?: string; target: string }>): Record<string, string> {
    const pathMap: Record<string, string> = {}

    for (const edge of outgoingEdges) {
        const sourceHandle = edge.sourceHandle || ''
        // Extract the output index from sourceHandle (e.g., "conditionAgentLangGraph_0-output-0" -> "0")
        const match = sourceHandle.match(/-output-(\d+)$/)
        const outputIndex = match ? match[1] : '0'
        pathMap[outputIndex] = edge.target
    }

    return pathMap
}
