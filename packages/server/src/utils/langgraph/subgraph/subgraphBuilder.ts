import { IReactFlowNode } from '../../../Interface'
import { NativeGraphBuildContext } from '../state/annotation'
import { FlowDataFilter } from '../FlowDataFilter'
import { SubgraphMetadata } from '../execution/types'
import { buildNodeMetadataMap } from '../streaming/nodeStatusStreamer'
import logger from '../../../utils/logger'

// Forward declaration - will be set by the builder to avoid circular dependency
let buildGraphFunction: (context: NativeGraphBuildContext) => Promise<SubgraphBuildResult>

/**
 * Result of building a subgraph
 */
export interface SubgraphBuildResult {
    /** The compiled subgraph */
    compiledGraph: any
    /** Metadata for all subgraphs (including nested ones) */
    subgraphMetadata: SubgraphMetadata[]
}

/**
 * Sets the buildGraph function reference to avoid circular dependency
 * This must be called by the NativeLangGraphBuilder during initialization
 */
export function setGraphBuilder(builder: (context: NativeGraphBuildContext) => Promise<SubgraphBuildResult>): void {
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
 * 5. Returns a COMPILED subgraph with metadata that LangGraph can embed natively
 *
 * IMPORTANT: We return the compiled subgraph directly (not a wrapper function)
 * so that LangGraph can properly handle checkpointing and interrupts.
 * When a compiled graph is passed to addNode(), LangGraph treats it as a
 * native subgraph with its own checkpoint namespace.
 *
 * @param node - The ExecuteFlow node definition
 * @param context - The graph build context
 * @returns SubgraphBuildResult with compiled graph and metadata
 */
export async function buildSubgraphForExecuteFlow(
    node: IReactFlowNode,
    context: NativeGraphBuildContext
): Promise<SubgraphBuildResult> {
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

    const subgraphResult = await buildGraphFunction({
        ...context,
        flowData: filterResult.flowData,
        chatflowId: selectedFlowId,
        parentFlowStack: currentStack
    })

    // Build node metadata map for this subgraph
    const nodeMetadataMap = buildNodeMetadataMap(
        filterResult.flowData.nodes,
        filterResult.flowData.edges
    )

    // Create metadata for this subgraph
    const thisSubgraphMetadata: SubgraphMetadata = {
        executeFlowNodeId: node.id,
        subgraphFlowId: selectedFlowId,
        subgraphFlowName: selectedFlow.name,
        nodeMetadataMap
    }

    // Compile the subgraph with checkpointer: true
    // This tells LangGraph to inherit the parent graph's checkpointer
    // Required for proper interrupt/resume behavior in subgraphs
    // See: https://github.com/langchain-ai/langgraph/issues/4796
    const compiledSubgraph = subgraphResult.compiledGraph.compile({ checkpointer: true })

    logger.info(`[LangGraph] Subgraph for ExecuteFlow node ${node.id} built and compiled successfully`)

    // Return the compiled subgraph with metadata (including nested subgraph metadata)
    return {
        compiledGraph: compiledSubgraph,
        subgraphMetadata: [thisSubgraphMetadata, ...subgraphResult.subgraphMetadata]
    }
}
