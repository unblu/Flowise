import { IReactFlowNode } from '../../../Interface'
import { NativeGraphBuildContext } from '../state/annotation'
import { FlowDataFilter } from '../FlowDataFilter'
import logger from '../../../utils/logger'

// Forward declaration - will be set by the builder to avoid circular dependency
let buildGraphFunction: (context: NativeGraphBuildContext) => Promise<any>

/**
 * Sets the buildGraph function reference to avoid circular dependency
 * This must be called by the NativeLangGraphBuilder during initialization
 */
export function setGraphBuilder(builder: (context: NativeGraphBuildContext) => Promise<any>): void {
    buildGraphFunction = builder
}

/**
 * Builds a compiled subgraph for an ExecuteFlow node
 *
 * This function:
 * 1. Loads the selected flow from the database
 * 2. Checks for circular dependencies
 * 3. Filters UI-only and unreachable nodes
 * 4. Recursively builds the subgraph
 * 5. Returns a COMPILED subgraph that LangGraph can embed natively
 *
 * IMPORTANT: We return the compiled subgraph directly (not a wrapper function)
 * so that LangGraph can properly handle checkpointing and interrupts.
 * When a compiled graph is passed to addNode(), LangGraph treats it as a
 * native subgraph with its own checkpoint namespace.
 *
 * @param node - The ExecuteFlow node definition
 * @param context - The graph build context
 * @returns A compiled StateGraph that can be passed directly to addNode()
 */
export async function buildSubgraphForExecuteFlow(
    node: IReactFlowNode,
    context: NativeGraphBuildContext
): Promise<any> {
    const selectedFlowId = node.data.inputs?.executeFlowSelectedFlow as string

    if (!selectedFlowId) {
        throw new Error(`ExecuteFlow node ${node.id} has no selectedFlow configured`)
    }

    // Build the parent flow stack for circular dependency detection
    const parentFlowStack = context.parentFlowStack || []
    const currentStack = [...parentFlowStack, context.chatflowId]

    // Check for circular dependencies
    if (currentStack.includes(selectedFlowId)) {
        const cycle = [...currentStack, selectedFlowId].join(' → ')
        throw new Error(
            `Circular dependency detected: ${cycle}. ` +
                `ExecuteFlow node ${node.id} in flow ${context.chatflowId} cannot execute flow ${selectedFlowId} ` +
                `because it would create a circular reference.`
        )
    }

    logger.info(`[LangGraph] Building subgraph for ExecuteFlow node ${node.id}: loading flow ${selectedFlowId}`)

    // Load the selected flow from database
    const selectedFlow = await context.appDataSource.getRepository(context.databaseEntities['ChatFlow']).findOne({
        where: { id: selectedFlowId }
    })

    if (!selectedFlow) {
        throw new Error(`Flow with ID ${selectedFlowId} not found`)
    }

    // Parse the subflow's flowData
    const subflowData = JSON.parse(selectedFlow.flowData)

    logger.debug(`[LangGraph] Subflow "${selectedFlow.name}" loaded: ${subflowData.nodes.length} nodes, ${subflowData.edges.length} edges`)

    // Filter UI-only and unreachable nodes from subflow
    const flowDataFilter = new FlowDataFilter()
    const filterResult = flowDataFilter.filterUIOnlyNodes(subflowData)

    logger.debug(`[LangGraph] Subflow filtered: ${filterResult.filteredNodesCount} nodes removed`)

    // Build the subgraph recursively
    if (!buildGraphFunction) {
        throw new Error('Graph builder not initialized. Call setGraphBuilder() first.')
    }

    const subgraph = await buildGraphFunction({
        ...context,
        flowData: filterResult.flowData,
        chatflowId: selectedFlowId,
        parentFlowStack: currentStack
    })

    // Compile the subgraph WITHOUT a checkpointer
    // The parent graph's checkpointer will automatically propagate to this subgraph
    // This allows LangGraph to properly handle interrupts and state persistence
    const compiledSubgraph = subgraph.compile()

    logger.info(`[LangGraph] Subgraph for ExecuteFlow node ${node.id} built and compiled successfully`)

    // Return the compiled subgraph directly
    // LangGraph will embed this as a native subgraph with proper checkpoint handling
    return compiledSubgraph
}
