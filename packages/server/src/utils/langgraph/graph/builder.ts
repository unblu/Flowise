import { StateGraph, START, END } from '@langchain/langgraph'
import { AgentFlowState, agentFlowStateChannels } from '../state/schema'
import { IReactFlowObject, IReactFlowNode, IReactFlowEdge } from '../../../Interface'
import logger from '../../../utils/logger'

/**
 * Node type mappings to LangGraph node functions
 */
interface NodeRegistry {
    [key: string]: (nodeData: IReactFlowNode, appDataSource: any, databaseEntities: any, options?: any) => Promise<(state: AgentFlowState) => Promise<Partial<AgentFlowState>>>
}

/**
 * Graph build context containing all necessary data
 */
export interface GraphBuildContext {
    flowData: IReactFlowObject
    chatflowId: string
    appDataSource: any
    databaseEntities: any
    telemetry?: any
    cachePool?: any
    componentNodes: any
    overrideConfig?: Record<string, any>
}

/**
 * Builds a LangGraph StateGraph from flowData JSON
 */
export class AgentFlowGraphBuilder {
    private nodeRegistry: NodeRegistry = {}
    private componentNodes: any

    constructor(componentNodes: any) {
        this.componentNodes = componentNodes
    }

    /**
     * Register a node type handler
     */
    registerNodeType(nodeType: string, handler: any): void {
        this.nodeRegistry[nodeType] = handler
    }

    /**
     * Main method to build graph from flowData
     */
    async buildGraph(context: GraphBuildContext): Promise<StateGraph<AgentFlowState>> {
        const { flowData, chatflowId, appDataSource, databaseEntities, overrideConfig } = context
        const { nodes, edges } = flowData

        logger.info(`[LangGraph] Building graph for chatflow ${chatflowId}`)
        logger.info(`[LangGraph] Total nodes: ${nodes.length}`)
        logger.info(`[LangGraph] Total edges: ${edges.length}`)
        logger.info(`[LangGraph] All nodes:`, JSON.stringify(nodes.map(n => ({ id: n.id, name: n.data.name, label: n.data.label })), null, 2))
        logger.info(`[LangGraph] All edges:`, JSON.stringify(edges.map(e => ({ source: e.source, target: e.target, targetHandle: e.targetHandle })), null, 2))

        // Create new StateGraph with our state channels
        const graph = new StateGraph<AgentFlowState>({ channels: agentFlowStateChannels } as any)

        // Find start and end nodes
        const startNodeNames = ['startAgentflow', 'unbluBotStartAgentflow']
        const startNodes = nodes.filter((node) => startNodeNames.includes(node.data.name))
        const finishNodes = nodes.filter((node) => node.data.name === 'finishDialogAgentflow')

        if (startNodes.length === 0) {
            throw new Error('AgentFlow must have at least one Start node')
        }

        if (startNodes.length > 1) {
            throw new Error('AgentFlow can only have one Start node')
        }

        const startNode = startNodes[0]

        // Build dependency graph to understand node connections
        const nodeMap = new Map<string, IReactFlowNode>()
        const outgoingEdges = new Map<string, IReactFlowEdge[]>()
        const incomingEdges = new Map<string, IReactFlowEdge[]>()

        nodes.forEach((node) => nodeMap.set(node.id, node))

        edges.forEach((edge) => {
            if (!outgoingEdges.has(edge.source)) {
                outgoingEdges.set(edge.source, [])
            }
            outgoingEdges.get(edge.source)!.push(edge)

            if (!incomingEdges.has(edge.target)) {
                incomingEdges.set(edge.target, [])
            }
            incomingEdges.get(edge.target)!.push(edge)
        })

        // Create node functions for each node in the flow
        const nodeFunctions = new Map<string, (state: AgentFlowState) => Promise<Partial<AgentFlowState>>>()

        for (const node of nodes) {
            const nodeName = node.data.name

            // Load node implementation
            const nodeFunction = await this.createNodeFunction(node, {
                appDataSource,
                databaseEntities,
                componentNodes: this.componentNodes,
                chatflowId,
                overrideConfig,
                outgoingEdges: outgoingEdges.get(node.id) || [],
                incomingEdges: incomingEdges.get(node.id) || [],
                reactFlowNodes: nodes,
                allNodes: nodes,
                allEdges: edges
            })

            nodeFunctions.set(node.id, nodeFunction)

            // Add node to graph
            graph.addNode(node.id, nodeFunction)
        }

        // Add edges between nodes
        this.addEdgesToGraph(graph, nodes, edges, outgoingEdges, nodeMap)

        // Connect START to the first start node
        ;(graph as any).addEdge(START, startNode.id)

        // Connect finish nodes to END
        for (const finishNode of finishNodes) {
            // Finish nodes will conditionally route to END based on their logic
            // The node function itself will determine when to end
        }

        logger.debug(`[LangGraph] Built graph with ${nodes.length} nodes and ${edges.length} edges for chatflow ${chatflowId}`)

        return graph
    }

    /**
     * Create a node function wrapper that calls the appropriate node implementation
     */
    private async createNodeFunction(
        reactFlowNode: IReactFlowNode,
        context: any
    ): Promise<(state: AgentFlowState) => Promise<Partial<AgentFlowState>>> {
        const nodeName = reactFlowNode.data.name
        const nodeId = reactFlowNode.id

        // Import the node module
        const component = context.componentNodes[nodeName]
        if (!component) {
            throw new Error(`Node type "${nodeName}" not found in component registry`)
        }

        const nodeModulePath = component.filePath
        logger.debug(`[LangGraph] Loading node ${nodeId} (${nodeName}) from ${nodeModulePath}`)

        // Dynamically import the node class
        const nodeModule = await import(nodeModulePath)
        const NodeClass = nodeModule.nodeClass

        if (!NodeClass) {
            throw new Error(`Node class not found for "${nodeName}" at ${nodeModulePath}`)
        }

        const nodeInstance = new NodeClass()

        // Return wrapper function that executes the node
        return async (state: AgentFlowState): Promise<Partial<AgentFlowState>> => {
            try {
                logger.debug(`[LangGraph] Executing node ${nodeId} (${nodeName})`)

                // Prepare node data
                const nodeData = reactFlowNode.data

                // Build input based on previous nodes
                const input = await this.buildNodeInput(state, reactFlowNode, context)

                logger.info(`[LangGraph] Node ${nodeId} (${nodeName}):`)
                logger.info(`  - nodeData.inputs: ${JSON.stringify(nodeData.inputs, null, 2)}`)
                logger.info(`  - input (from previous nodes): ${JSON.stringify(input, null, 2)}`)
                logger.info(`  - incoming edges: ${context.incomingEdges.length}`)

                // Prepare agentflowRuntime for the node
                const agentflowRuntime = {
                    state: state.state,
                    chatHistory: state.chatHistory,
                    form: state.form
                }

                // Execute the node with proper context
                const result = await nodeInstance.run(nodeData, input, {
                    appDataSource: context.appDataSource,
                    databaseEntities: context.databaseEntities,
                    componentNodes: context.componentNodes,
                    chatflowid: context.chatflowId,
                    chatflowId: context.chatflowId,
                    sessionId: state.sessionId,
                    chatId: state.chatId,
                    agentflowRuntime,
                    overrideConfig: state.overrideConfig || context.overrideConfig || {},
                    pastChatHistory: [],  // TODO: Load from database
                    prependedChatHistory: [],
                    cachePool: context.cachePool
                })

                // Extract state updates and output from result
                // Nodes return: { id, name, input, output, state }
                let stateUpdates: Record<string, any> = {}
                let nodeOutput: any = result

                if (result && typeof result === 'object') {
                    if (result.state) {
                        stateUpdates = result.state
                    }
                    if (result.output !== undefined) {
                        nodeOutput = result.output
                    }
                }

                // Create execution node record
                const executionNode = {
                    nodeId,
                    nodeLabel: reactFlowNode.data.label || nodeName,
                    executionNodeId: `${state.executionId}_${nodeId}_${state.executionTrace.length}`,
                    data: {
                        input,
                        output: result,
                        state: stateUpdates,
                        chatHistory: state.chatHistory
                    },
                    previousNodeIds: this.getPreviousNodeIds(reactFlowNode, context.incomingEdges),
                    status: 'FINISHED' as const,
                    timestamp: new Date().toISOString()
                }

                // Prepare state updates to return
                const updates: Partial<AgentFlowState> = {
                    executionTrace: [executionNode],
                    currentNodeId: nodeId,
                    output: nodeOutput  // Use extracted output
                }

                // Merge state updates if present
                if (Object.keys(stateUpdates).length > 0) {
                    updates.state = stateUpdates
                }

                return updates
            } catch (error: any) {
                logger.error(`[LangGraph] Error executing node ${nodeId} (${nodeName}):`, error)

                // Create error execution node
                const errorNode: any = {
                    nodeId,
                    nodeLabel: reactFlowNode.data.label || nodeName,
                    executionNodeId: `${state.executionId}_${nodeId}_${state.executionTrace.length}`,
                    data: {
                        input: undefined,
                        output: undefined,
                        state: undefined,
                        chatHistory: undefined,
                        usedTools: undefined,
                        sourceDocuments: undefined,
                        artifacts: undefined,
                        error: error.message,
                        stack: error.stack
                    },
                    previousNodeIds: this.getPreviousNodeIds(reactFlowNode, context.incomingEdges),
                    status: 'ERROR' as const,
                    timestamp: new Date().toISOString()
                }

                return {
                    executionTrace: [errorNode],
                    error: {
                        message: error.message,
                        nodeId,
                        stack: error.stack
                    }
                }
            }
        }
    }

    /**
     * Build input for a node based on incoming edges and state
     *
     * For AgentFlow nodes, the input consists of TWO parts:
     * 1. Data from previous execution nodes (e.g., startNode output)
     * 2. Configuration/connected nodes from the flow definition (e.g., chatOpenAI model)
     *
     * The nodeData.inputs tells us WHICH nodes should be connected.
     * We need to look up those nodes from the flow and include them.
     */
    private async buildNodeInput(state: AgentFlowState, node: IReactFlowNode, context: any): Promise<any> {
        const nodeName = node.data.name
        const nodeInputs = node.data.inputs || {}

        // Start node: use the input from state
        if (nodeName === 'startAgentflow' || nodeName === 'unbluBotStartAgentflow') {
            // For start node, check if it's form input or chat input
            const startInputType = nodeInputs.startInputType
            if (startInputType === 'formInput') {
                return state.form
            }
            return state.input
        }

        // For other nodes, build input object with:
        // 1. Outputs from execution flow (previous nodes that executed)
        // 2. Node configurations from the flow definition
        const inputs: Record<string, any> = {}

        // Part 1: Get outputs from nodes that have already executed (execution flow)
        // These are the data outputs from nodes that ran (e.g., Start node output)
        const incomingEdges = context.incomingEdges || []
        const executionInputs: Record<string, any> = {}

        for (const edge of incomingEdges) {
            const sourceExecutions = state.executionTrace.filter((exec) => exec.nodeId === edge.source)
            if (sourceExecutions.length > 0) {
                const lastExecution = sourceExecutions[sourceExecutions.length - 1]
                // Use the actual output, not the full result object
                // lastExecution.data.output contains the node's output
                let output = lastExecution.data.output

                // If output is a result object with .output property, unwrap it
                if (output && typeof output === 'object' && 'output' in output && output.id && output.name) {
                    // This is a result object (id, name, input, output, state)
                    // We want just the .output part
                    output = output.output
                }

                executionInputs[edge.source] = output
            }
        }

        // If only one execution input, use it directly (like combineNodeInputs does)
        // If multiple, combine them as { json: { nodeId: output } }
        if (Object.keys(executionInputs).length === 1) {
            // Single input: return it directly as the main input
            const singleInput = Object.values(executionInputs)[0]
            return singleInput
        } else if (Object.keys(executionInputs).length > 1) {
            // Multiple inputs: combine them
            const combined: any = { json: {} }
            for (const [nodeId, output] of Object.entries(executionInputs)) {
                if (output && typeof output === 'object' && output.json) {
                    combined.json[nodeId] = output.json
                } else {
                    combined.json[nodeId] = output
                }
            }
            return combined
        }

        // Part 2: Get node configurations from connected nodes OR embedded configs
        // Look at ALL edges (not just incoming edges that are in the execution path)
        // Some nodes (like LLM, Tool) have configuration nodes connected to them
        const allEdges = context.allEdges || []
        for (const edge of allEdges) {
            // Find edges where this node is the target
            if (edge.target === node.id) {
                // Get the source node (this could be a config node like ChatOpenAI)
                const sourceNode = context.reactFlowNodes.find((n: IReactFlowNode) => n.id === edge.source)
                if (!sourceNode) continue

                // Extract the input parameter name from the target handle
                // Format: "nodeId-paramName" -> we want "paramName"
                const targetHandle = edge.targetHandle || ''
                const inputParamName = targetHandle.replace(`${node.id}-`, '')

                // Only add if this is not an execution flow edge (those were handled in Part 1)
                // Execution flow edges connect to nodes that execute in sequence
                // Config edges connect to nodes that provide configuration
                const isExecutionEdge = state.executionTrace.some((exec) => exec.nodeId === edge.source)
                if (!isExecutionEdge && inputParamName) {
                    // This is a configuration node - add its data
                    inputs[inputParamName] = sourceNode.data
                }
            }
        }

        // Part 3: Handle embedded configurations
        // Some nodes have configurations embedded in nodeData.inputs instead of separate nodes
        // For example, LLM nodes have llmModelConfig with the model settings
        if (nodeInputs.llmModel && nodeInputs.llmModelConfig) {
            // Create a synthetic input with the model configuration
            // The node expects input.chatOpenAI (or whatever the model name is)
            inputs[nodeInputs.llmModel] = {
                name: nodeInputs.llmModel,
                inputs: nodeInputs.llmModelConfig
            }
        }

        // If no inputs were collected, return state.input
        if (Object.keys(inputs).length === 0) {
            return state.input
        }

        return inputs
    }

    /**
     * Get previous node IDs from incoming edges
     */
    private getPreviousNodeIds(node: IReactFlowNode, incomingEdges: IReactFlowEdge[]): string[] {
        return incomingEdges.map((edge) => edge.source)
    }

    /**
     * Add edges to the graph based on the flow structure
     */
    private addEdgesToGraph(
        graph: StateGraph<AgentFlowState>,
        nodes: IReactFlowNode[],
        edges: IReactFlowEdge[],
        outgoingEdges: Map<string, IReactFlowEdge[]>,
        nodeMap: Map<string, IReactFlowNode>
    ): void {
        // Group edges by source node
        for (const [sourceId, edgesFromNode] of outgoingEdges.entries()) {
            const sourceNode = nodeMap.get(sourceId)
            if (!sourceNode) continue

            const nodeName = sourceNode.data.name

            // Check if this is a conditional node (has multiple outputs or specific condition logic)
            const isConditionalNode = nodeName === 'conditionAgentflow' || nodeName === 'conditionAgentAgentflow' || edgesFromNode.length > 1

            if (isConditionalNode && edgesFromNode.length > 1) {
                // Create conditional edges
                const routingFunction = (state: AgentFlowState): string => {
                    // The node's output should indicate which branch to take
                    // This will be determined by the condition node implementation
                    const lastExecution = state.executionTrace[state.executionTrace.length - 1]
                    if (lastExecution && lastExecution.nodeId === sourceId) {
                        const output = lastExecution.data.output
                        if (output && output.selectedOutputAnchor) {
                            return output.selectedOutputAnchor
                        }
                    }

                    // Default to first edge if no selection
                    return edgesFromNode[0].target
                }

                // Build routing map
                const pathMap: Record<string, string> = {}
                for (const edge of edgesFromNode) {
                    const anchorId = edge.sourceHandle || edge.target
                    pathMap[anchorId] = edge.target
                }

                ;(graph as any).addConditionalEdges(sourceId, routingFunction, pathMap)
            } else if (edgesFromNode.length === 1) {
                // Simple edge
                const targetId = edgesFromNode[0].target
                ;(graph as any).addEdge(sourceId, targetId)
            }

            // Special handling for finish nodes
            if (nodeName === 'finishDialogAgentflow') {
                ;(graph as any).addEdge(sourceId, END)
            }

            // Special handling for loop nodes
            if (nodeName === 'loopAgentflow') {
                // Loop nodes will use conditional edges to either loop back or continue
                // The routing is determined by the node implementation
            }
        }
    }
}

/**
 * Factory function to create and configure a graph builder
 */
export async function createGraphBuilder(componentNodes: any): Promise<AgentFlowGraphBuilder> {
    const builder = new AgentFlowGraphBuilder(componentNodes)

    // Register custom node handlers if needed
    // builder.registerNodeType('customNode', customHandler)

    return builder
}
