import { StateGraph, START, END } from '@langchain/langgraph'
import { IReactFlowEdge } from '../../../Interface'
import logger from '../../../utils/logger'

// Import from modular files
import { AgentState, AgentStateType, NativeGraphBuildContext, CONDITIONAL_NODE_TYPES } from '../state/annotation'
import { createRoutingFunction, createLoopRoutingFunction, buildPathMap } from '../routing/conditionalRouting'
import { createNodeFunction } from '../nodes/nodeFactory'
import { buildSubgraphForExecuteFlow, setGraphBuilder } from '../subgraph/subgraphBuilder'

// Re-export types for convenience
export { AgentStateType, NativeGraphBuildContext } from '../state/annotation'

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

    constructor(componentNodes: any) {
        this.componentNodes = componentNodes
        // Register this builder's buildGraph method for subgraph building
        setGraphBuilder(this.buildGraph.bind(this))
    }

    /**
     * Build a native LangGraph StateGraph from a Flowise flow definition
     *
     * @param context - The build context containing flow data and dependencies
     * @returns A StateGraph ready to be compiled
     */
    async buildGraph(context: NativeGraphBuildContext): Promise<StateGraph<AgentStateType>> {
        const { flowData, chatflowId } = context
        const { nodes, edges } = flowData

        logger.info(`[LangGraph] ========== GRAPH BUILD START ==========`)
        logger.info(`[LangGraph] Building graph for chatflow ${chatflowId}`)
        logger.info(`[LangGraph] Total nodes: ${nodes.length}`)
        logger.info(`[LangGraph] Total edges: ${edges.length}`)

        // Log all nodes
        logger.info(`[LangGraph] Nodes in flow:`)
        for (const node of nodes) {
            logger.info(`[LangGraph]   - ${node.id} (name=${node.data.name}, type=${node.data.type}, label=${node.data.label})`)
        }

        // Log all edges
        logger.info(`[LangGraph] Edges in flow:`)
        for (const edge of edges) {
            logger.info(`[LangGraph]   - ${edge.source} -> ${edge.target} (sourceHandle=${edge.sourceHandle})`)
        }

        // Create StateGraph with native annotation
        logger.info(`[LangGraph] Creating StateGraph with AgentState annotation...`)
        const graph = new StateGraph(AgentState)
        logger.info(`[LangGraph] StateGraph created`)

        // Find and validate start node
        logger.info(`[LangGraph] Finding start node...`)
        const startNode = this.findStartNode(nodes)
        logger.info(`[LangGraph] Start node found: ${startNode.id} (${startNode.data.name})`)

        // Add all nodes to the graph
        logger.info(`[LangGraph] Adding nodes to graph...`)
        await this.addNodesToGraph(graph, nodes, context)
        logger.info(`[LangGraph] All nodes added`)

        // Add edges to the graph
        logger.info(`[LangGraph] Adding edges to graph...`)
        this.addEdgesToGraph(graph, nodes, edges)
        logger.info(`[LangGraph] All edges added`)

        // Connect START to the start node
        logger.info(`[LangGraph] Connecting START -> ${startNode.id}`)
        ;(graph as any).addEdge(START, startNode.id)

        // Connect terminal nodes to END
        logger.info(`[LangGraph] Connecting terminal nodes to END...`)
        this.connectTerminalNodes(graph, nodes, edges)

        logger.info(`[LangGraph] ========== GRAPH BUILD END ==========`)
        return graph
    }

    /**
     * Find and validate the start node in the flow
     */
    private findStartNode(nodes: any[]): any {
        const startNodes = nodes.filter((node) => node.data.name === 'startAgentflow')

        if (startNodes.length === 0) {
            throw new Error('Agentflow must have a Start node (startAgentflow)')
        }
        if (startNodes.length > 1) {
            throw new Error('Agentflow can only have one Start node')
        }

        return startNodes[0]
    }

    /**
     * Add all nodes to the graph
     */
    private async addNodesToGraph(graph: StateGraph<AgentStateType>, nodes: any[], context: NativeGraphBuildContext): Promise<void> {
        for (const node of nodes) {
            const nodeId = node.id
            const nodeName = node.data.name

            logger.info(`[LangGraph] Adding node: ${nodeId} (${nodeName})`)

            try {
                if (nodeName === 'executeFlowAgentflow') {
                    // Special handling for ExecuteFlow nodes - embed compiled subgraph
                    // LangGraph natively handles compiled graphs as subgraphs with proper
                    // checkpoint namespacing and interrupt propagation
                    logger.info(`[LangGraph]   -> ExecuteFlow node, building subgraph...`)
                    const compiledSubgraph = await buildSubgraphForExecuteFlow(node, context)
                    graph.addNode(nodeId, compiledSubgraph)
                    logger.info(`[LangGraph]   -> Compiled subgraph added for ${nodeId}`)
                } else {
                    // Regular nodes
                    logger.info(`[LangGraph]   -> Creating node function...`)
                    const nodeFunction = await createNodeFunction(node, context)
                    graph.addNode(nodeId, nodeFunction)
                    logger.info(`[LangGraph]   -> Node function added for ${nodeId}`)
                }
            } catch (error: any) {
                logger.error(`[LangGraph] Error adding node ${nodeId} (${nodeName}): ${error.message}`)
                logger.error(`[LangGraph] Error stack: ${error.stack}`)
                throw error
            }
        }
    }

    /**
     * Add edges to the graph, handling both regular and conditional edges
     */
    private addEdgesToGraph(graph: StateGraph<AgentStateType>, nodes: any[], edges: IReactFlowEdge[]): void {
        // Identify condition nodes
        logger.info(`[LangGraph] Identifying condition nodes (types: ${CONDITIONAL_NODE_TYPES.join(', ')})...`)
        const conditionNodes = nodes.filter((node) => CONDITIONAL_NODE_TYPES.includes(node.data.type))
        const conditionNodeIds = new Set(conditionNodes.map((node) => node.id))
        logger.info(`[LangGraph] Found ${conditionNodes.length} condition nodes: ${conditionNodes.map((n) => n.id).join(', ') || 'none'}`)

        // Group edges by source for conditional routing
        const edgesBySource = this.groupEdgesBySource(edges)

        // Add regular edges (skip condition node edges)
        logger.info(`[LangGraph] Adding regular edges...`)
        let regularEdgeCount = 0
        for (const edge of edges) {
            if (conditionNodeIds.has(edge.source)) {
                logger.info(`[LangGraph]   - Skipping edge ${edge.source} -> ${edge.target} (condition node source)`)
                continue
            }
            logger.info(`[LangGraph]   - Adding edge: ${edge.source} -> ${edge.target}`)
            ;(graph as any).addEdge(edge.source, edge.target)
            regularEdgeCount++
        }
        logger.info(`[LangGraph] Added ${regularEdgeCount} regular edges`)

        // Add conditional edges for condition nodes
        logger.info(`[LangGraph] Adding conditional edges...`)
        for (const conditionNode of conditionNodes) {
            const nodeId = conditionNode.id
            const nodeType = conditionNode.data.type
            const outgoingEdges = edgesBySource[nodeId] || []

            logger.info(`[LangGraph]   - Condition node ${nodeId} (type: ${nodeType}) has ${outgoingEdges.length} outgoing edges`)

            if (outgoingEdges.length === 0) {
                logger.warn(`[LangGraph]   - WARNING: Condition node ${nodeId} has no outgoing edges!`)
                continue
            }

            // Special handling for Loop nodes
            if (nodeType === 'Loop') {
                // Loop nodes can route to any previous node (dynamic target from output.nodeID)
                // We need to include all possible targets: the edge target + END + all node IDs
                const defaultTarget = outgoingEdges[0]?.target || END

                // Get the loopBackToNode from the node's inputs to find the actual target
                const loopBackToNode = conditionNode.data.inputs?.loopBackToNode as string
                const loopTargetId = loopBackToNode?.split('-')[0]

                // Possible targets: the configured loop target + END (for when max iterations reached)
                const possibleTargets = loopTargetId
                    ? [loopTargetId, END]
                    : [defaultTarget, END]

                logger.info(`[LangGraph]   - Loop node targets: ${possibleTargets.join(', ')}`)

                const routingFn = createLoopRoutingFunction(nodeId, defaultTarget)
                ;(graph as any).addConditionalEdges(nodeId, routingFn, possibleTargets)
                logger.info(`[LangGraph]   - Loop conditional edges added for ${nodeId}`)
            } else {
                // Standard conditional routing for other condition nodes
                const pathMap = buildPathMap(outgoingEdges)
                const possibleTargets = Object.values(pathMap)
                logger.info(`[LangGraph]   - PathMap: ${JSON.stringify(pathMap)}`)
                logger.info(`[LangGraph]   - Possible targets: ${possibleTargets.join(', ')}`)

                const routingFn = createRoutingFunction(pathMap, nodeId)
                ;(graph as any).addConditionalEdges(nodeId, routingFn, possibleTargets)
                logger.info(`[LangGraph]   - Conditional edges added for ${nodeId}`)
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
            logger.debug(`[LangGraph] Connecting terminal node ${terminalNode.id} to END`)
            ;(graph as any).addEdge(terminalNode.id, END)
        }
    }
}
