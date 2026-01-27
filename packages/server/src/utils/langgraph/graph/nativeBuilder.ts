import { StateGraph, START, END } from '@langchain/langgraph'
import { IReactFlowEdge } from '../../../Interface'
import logger from '../../../utils/logger'
import { lgLog } from '../logging'
import { LogContext } from '../logging/types'

// Import from modular files
import { AgentState, AgentStateType, NativeGraphBuildContext, CONDITIONAL_NODE_TYPES } from '../state/annotation'
import { createRoutingFunction, createLoopRoutingFunction, buildPathMap } from '../routing/conditionalRouting'
import { createNodeFunction } from '../nodes/nodeFactory'
import { SubgraphMetadata } from '../execution/types'
import { FlowFlattener } from '../flattening'

// Re-export types for convenience
export { AgentStateType, NativeGraphBuildContext } from '../state/annotation'

/**
 * Result of building a subgraph (or main graph)
 */
export interface SubgraphBuildResult {
    /** The compiled subgraph */
    compiledGraph: any
    /** Metadata for all subgraphs (including nested ones) */
    subgraphMetadata: SubgraphMetadata[]
}

/**
 * Native LangGraph builder - uses LangGraph patterns without wrapping legacy nodes
 *
 * This builder converts a Flowise flow definition into a LangGraph StateGraph.
 * It handles:
 * - Node creation and registration
 * - Edge connections (regular and conditional)
 * - Subgraph embedding for ExecuteFlow nodes
 * - Start and terminal node detection
 */
export class NativeLangGraphBuilder {
    private componentNodes: any
    private flowFlattener: FlowFlattener | null = null

    constructor(componentNodes: any) {
        this.componentNodes = componentNodes
    }

    /**
     * Initialize the FlowFlattener with data source dependencies
     * Called lazily when first building a graph that needs flattening
     */
    private initFlowFlattener(context: NativeGraphBuildContext): void {
        if (!this.flowFlattener) {
            this.flowFlattener = new FlowFlattener(
                context.appDataSource,
                context.databaseEntities
            )
        }
    }

    /**
     * Build a native LangGraph StateGraph from a Flowise flow definition
     *
     * This method now uses the "Flatten Before Build" architecture:
     * 1. Flatten all ExecuteFlow nodes into the parent graph
     * 2. Build a single flat graph with all nodes directly visible
     *
     * @param context - The build context containing flow data and dependencies
     * @returns SubgraphBuildResult with the StateGraph and collected subgraph metadata
     */
    async buildGraph(context: NativeGraphBuildContext): Promise<SubgraphBuildResult> {
        const { flowData, chatflowId, parentFlowStack } = context

        const logCtx: LogContext = { chatflowId }

        // Initialize FlowFlattener if needed
        this.initFlowFlattener(context)

        // Step 1: Flatten ExecuteFlow nodes (only at root level, not for recursive builds)
        // The FlowFlattener handles recursive flattening internally
        let flattenedFlowData = flowData
        let subgraphMetadata: SubgraphMetadata[] = []

        // Only flatten at the root level (parentFlowStack is empty or undefined)
        if (!parentFlowStack || parentFlowStack.length === 0) {
            console.log(`[DEBUG nativeBuilder] Starting flattening for flow ${chatflowId}`)
            const flattenResult = await this.flowFlattener!.flatten(
                flowData,
                chatflowId,
                parentFlowStack || []
            )
            flattenedFlowData = flattenResult.flowData
            subgraphMetadata = flattenResult.subgraphMetadata
            console.log(`[DEBUG nativeBuilder] Flattening done. Nodes: ${flattenedFlowData.nodes.length}, Subgraphs: ${subgraphMetadata.length}`)
        } else {
            console.log(`[DEBUG nativeBuilder] Skipping flattening (parentFlowStack not empty): ${JSON.stringify(parentFlowStack)}`)
        }

        const { nodes, edges } = flattenedFlowData

        // Log graph build start
        lgLog.graph.buildStart(chatflowId, nodes.length, edges.length, logCtx)

        // Create StateGraph with native annotation
        const graph = new StateGraph(AgentState)

        // Find and validate start node
        const startNode = this.findStartNode(nodes)

        // Identify conditional and terminal nodes for logging
        const conditionalNodeIds = nodes.filter((node) => CONDITIONAL_NODE_TYPES.includes(node.data.type)).map((n) => n.id)
        const nodeIdsWithOutgoingEdges = new Set(edges.map((edge) => edge.source))
        const terminalNodeIds = nodes.filter((node) => !nodeIdsWithOutgoingEdges.has(node.id)).map((n) => n.id)

        // Log graph structure
        lgLog.graph.structure(nodes, edges, conditionalNodeIds, terminalNodeIds, logCtx)

        // Add all nodes to the graph (ExecuteFlow nodes are already expanded, skip them)
        await this.addNodesToGraph(graph, nodes, context)

        // Add edges to the graph
        this.addEdgesToGraph(graph, nodes, edges, logCtx)

        // Connect START to the start node
        ;(graph as any).addEdge(START, startNode.id)

        // Connect terminal nodes to END
        this.connectTerminalNodes(graph, nodes, edges)

        // Log graph build complete
        lgLog.graph.buildComplete(chatflowId, 0, logCtx)

        console.log(`\n[DEBUG nativeBuilder] ========== GRAPH BUILD COMPLETE ==========`)
        console.log(`[DEBUG nativeBuilder] Total nodes in graph: ${nodes.length}`)
        console.log(`[DEBUG nativeBuilder] Subgraph metadata count: ${subgraphMetadata.length}`)
        console.log(`[DEBUG nativeBuilder] ==============================================\n`)

        return {
            compiledGraph: graph,
            subgraphMetadata
        }
    }

    /**
     * Find and validate the start node in the flow
     */
    private findStartNode(nodes: any[]): any {
        const startNodeNames = ['startAgentflow', 'unbluBotStartAgentflow']
        const startNodes = nodes.filter((node) => startNodeNames.includes(node.data.name))

        if (startNodes.length === 0) {
            throw new Error('Agentflow must have a Start node (startAgentflow or unbluBotStartAgentflow)')
        }
        if (startNodes.length > 1) {
            throw new Error('Agentflow can only have one Start node')
        }

        return startNodes[0]
    }

    /**
     * Add all nodes to the graph
     *
     * With the "Flatten Before Build" architecture, ExecuteFlow nodes have already
     * been expanded into their constituent nodes. This method simply adds all
     * remaining nodes to the graph.
     *
     * Note: Subgraph metadata is collected during flattening, not here.
     */
    private async addNodesToGraph(
        graph: StateGraph<AgentStateType>,
        nodes: any[],
        context: NativeGraphBuildContext
    ): Promise<void> {
        console.log(`[DEBUG nativeBuilder] addNodesToGraph: ${nodes.length} nodes to add`)
        for (const node of nodes) {
            const nodeId = node.id
            const nodeName = node.data.name

            try {
                // Skip ExecuteFlow nodes - they should have been expanded during flattening
                // If we encounter one here, it means flattening wasn't applied (shouldn't happen)
                if (nodeName === 'executeFlowAgentflow') {
                    console.log(`[DEBUG nativeBuilder] SKIPPING ExecuteFlow node: ${nodeId}`)
                    logger.warn(`[LangGraph] ExecuteFlow node ${nodeId} found after flattening - skipping`)
                    continue
                }

                console.log(`[DEBUG nativeBuilder] ADDING node: ${nodeId} (${nodeName})`)
                // Create and add the node function
                const nodeFunction = await createNodeFunction(node, context)
                graph.addNode(nodeId, nodeFunction)
            } catch (error: any) {
                logger.error(`[LangGraph] Error adding node ${nodeId} (${nodeName}): ${error.message}`)
                throw error
            }
        }
    }

    /**
     * Add edges to the graph, handling both regular and conditional edges
     */
    private addEdgesToGraph(graph: StateGraph<AgentStateType>, nodes: any[], edges: IReactFlowEdge[], logCtx?: LogContext): void {
        // Identify condition nodes
        const conditionNodes = nodes.filter((node) => CONDITIONAL_NODE_TYPES.includes(node.data.type))
        const conditionNodeIds = new Set(conditionNodes.map((node) => node.id))

        // Group edges by source for conditional routing
        const edgesBySource = this.groupEdgesBySource(edges)

        // Add regular edges (skip condition node edges)
        for (const edge of edges) {
            if (conditionNodeIds.has(edge.source)) {
                continue
            }
            lgLog.routing.edgeTraversal(edge.source, edge.target, 'regular', logCtx)
            ;(graph as any).addEdge(edge.source, edge.target)
        }

        // Add conditional edges for condition nodes
        for (const conditionNode of conditionNodes) {
            const nodeId = conditionNode.id
            const nodeType = conditionNode.data.type
            const outgoingEdges = edgesBySource[nodeId] || []

            if (outgoingEdges.length === 0) {
                logger.warn(`[LangGraph] Condition node ${nodeId} has no outgoing edges`)
                continue
            }

            // Special handling for Loop nodes
            if (nodeType === 'Loop') {
                const defaultTarget = outgoingEdges[0]?.target || END
                const loopBackToNode = conditionNode.data.inputs?.loopBackToNode as string
                const loopTargetId = loopBackToNode?.split('-')[0]
                const possibleTargets = loopTargetId ? [loopTargetId, END] : [defaultTarget, END]

                const routingFn = createLoopRoutingFunction(nodeId, defaultTarget)
                ;(graph as any).addConditionalEdges(nodeId, routingFn, possibleTargets)
            } else {
                // Standard conditional routing for other condition nodes
                const pathMap = buildPathMap(outgoingEdges)
                const possibleTargets = Object.values(pathMap)

                lgLog.routing.pathMap(nodeId, pathMap, logCtx)

                const routingFn = createRoutingFunction(pathMap, nodeId)
                ;(graph as any).addConditionalEdges(nodeId, routingFn, possibleTargets)
            }
        }
    }

    /**
     * Group edges by their source node ID
     */
    private groupEdgesBySource(edges: IReactFlowEdge[]): Record<string, IReactFlowEdge[]> {
        const edgesBySource: Record<string, IReactFlowEdge[]> = {}
        for (const edge of edges) {
            if (!edgesBySource[edge.source]) {
                edgesBySource[edge.source] = []
            }
            edgesBySource[edge.source].push(edge)
        }
        return edgesBySource
    }

    /**
     * Find terminal nodes and connect them to END
     */
    private connectTerminalNodes(graph: StateGraph<AgentStateType>, nodes: any[], edges: IReactFlowEdge[]): void {
        const nodeIdsWithOutgoingEdges = new Set(edges.map((edge) => edge.source))
        const terminalNodes = nodes.filter((node) => !nodeIdsWithOutgoingEdges.has(node.id))

        for (const terminalNode of terminalNodes) {
            ;(graph as any).addEdge(terminalNode.id, END)
        }
    }
}
