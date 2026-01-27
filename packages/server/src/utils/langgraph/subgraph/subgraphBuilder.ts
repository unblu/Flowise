import { IReactFlowNode } from '../../../Interface'
import { NativeGraphBuildContext, AgentStateType } from '../state/annotation'
import { FlowDataFilter } from '../FlowDataFilter'
import { SubgraphMetadata } from '../execution/types'
import { buildNodeMetadataMap } from '../streaming/nodeStatusStreamer'
import logger from '../../../utils/logger'
import { BaseMessage } from '@langchain/core/messages'

// Forward declaration - will be set by the builder to avoid circular dependency
let buildGraphFunction: (context: NativeGraphBuildContext) => Promise<SubgraphBuildResult>

// System variables that should not be treated as node references
const SYSTEM_VARIABLES = new Set(['question', 'chat_history', 'state'])

/**
 * Resolves template variables in an input string.
 *
 * Supported patterns:
 * - {{question}} - User input from parent flow
 * - {{nodeId}} or {{nodeId.output}} - Node output references
 * - {{state.variableName}} - State variables
 */
function resolveTemplates(
    input: string,
    userInput: string,
    nodeOutputs: Record<string, { output?: unknown }>,
    stateObj: Record<string, unknown>
): string {
    let resolved = input

    // Resolve {{question}}
    resolved = resolved.replace(/\{\{question\}\}/gi, () => userInput)

    // Resolve {{nodeId}} or {{nodeId.output}}
    resolved = resolved.replace(/\{\{([a-zA-Z0-9_]+)(?:\.output)?\}\}/g, (match, nodeId) => {
        if (SYSTEM_VARIABLES.has(nodeId.toLowerCase())) {
            return match
        }
        const output = nodeOutputs[nodeId]?.output
        return output !== undefined ? String(output) : match
    })

    // Resolve {{state.variableName}}
    resolved = resolved.replace(/\{\{state\.([a-zA-Z0-9_]+)\}\}/g, (_, varName) => {
        const value = stateObj[varName]
        return value !== undefined ? String(value) : ''
    })

    return resolved
}

/**
 * Extracts string content from a message object.
 * Handles runtime BaseMessage objects and serialized LangChain format.
 */
function extractMessageContent(message: unknown): string | undefined {
    if (!message || typeof message !== 'object') {
        return undefined
    }

    const msg = message as Record<string, unknown>

    // Runtime BaseMessage objects have .content property
    if ('content' in msg && typeof msg.content === 'string') {
        return msg.content
    }

    // Serialized LangChain message format: { lc: 1, kwargs: { content: "..." } }
    if (msg.lc === 1 && typeof msg.kwargs === 'object' && msg.kwargs !== null) {
        const kwargs = msg.kwargs as Record<string, unknown>
        if (typeof kwargs.content === 'string') {
            return kwargs.content
        }
    }

    return undefined
}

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
    // sourceFlowId is the flow where THIS ExecuteFlow node exists (not the subgraph it invokes)
    // This is needed to distinguish between ExecuteFlow nodes with the same ID at different depths
    const thisSubgraphMetadata: SubgraphMetadata = {
        executeFlowNodeId: node.id,
        subgraphFlowId: selectedFlowId,
        subgraphFlowName: selectedFlow.name,
        nodeMetadataMap,
        sourceFlowId: context.chatflowId
    }

    // Compile the subgraph with checkpointer: true
    // This tells LangGraph to inherit the parent graph's checkpointer
    // Required for proper interrupt/resume behavior in subgraphs
    // See: https://github.com/langchain-ai/langgraph/issues/4796
    const compiledSubgraph = subgraphResult.compiledGraph.compile({ checkpointer: true })

    // Wrap the compiled subgraph so it returns the same format as a regular node
    // This ensures __nodeOutputs is populated for the ExecuteFlow node,
    // allowing downstream nodes (like DirectReply) to reference it via {{nodeId}}
    const executeFlowNodeId = node.id
    const executeFlowNodeLabel = node.data.label || executeFlowNodeId
    const executeFlowInput = node.data.inputs?.executeFlowInput as string | undefined

    const wrappedSubgraph = async (state: AgentStateType): Promise<Partial<AgentStateType> & { __nodeType: string; __nodeName: string }> => {
        const parentUserInput = state.__userInput || ''
        const nodeOutputs = state.__nodeOutputs || {}
        const stateObj = state.state || {}

        // Build the subgraph input state (explicit copy required for LangGraph state handling)
        const subgraphState: any = {
            messages: state.messages || [],
            state: stateObj,
            output: state.output,
            __userInput: parentUserInput,
            __humanInput: state.__humanInput,
            __loopCounters: state.__loopCounters || {},
            __formData: state.__formData || {},
            __iterationContext: state.__iterationContext,
            __nodeOutputs: nodeOutputs,
            input: state.input,
            chatHistory: state.chatHistory || []
        }

        // Resolve template variables in executeFlowInput if configured
        if (executeFlowInput) {
            const resolvedInput = resolveTemplates(executeFlowInput, parentUserInput, nodeOutputs, stateObj)
            subgraphState.__userInput = resolvedInput
            logger.info(`[LangGraph] ExecuteFlow ${executeFlowNodeId}: resolved input "${executeFlowInput}" -> "${resolvedInput}"`)
        } else {
            logger.info(`[LangGraph] ExecuteFlow ${executeFlowNodeId}: using parent __userInput="${parentUserInput}"`)
        }

        const result = await compiledSubgraph.invoke(subgraphState)
        const resultMessages: BaseMessage[] = result.messages || []

        // Extract output: try message content extraction, then fallback to last message
        let subgraphOutput = extractMessageContent(result.output) ?? result.output
        if (!subgraphOutput && resultMessages.length > 0) {
            const lastMessage = resultMessages[resultMessages.length - 1]
            subgraphOutput = typeof lastMessage.content === 'string' ? lastMessage.content : lastMessage.content
        }

        return {
            messages: resultMessages,
            state: result.state || {},
            __nodeOutputs: { [executeFlowNodeId]: { output: subgraphOutput } },
            __nodeType: 'ExecuteFlow',
            __nodeName: executeFlowNodeLabel,
            output: subgraphOutput
        }
    }

    logger.info(`[LangGraph] Subgraph for ExecuteFlow node ${node.id} built and compiled successfully`)

    // Return the wrapped subgraph with metadata (including nested subgraph metadata)
    return {
        compiledGraph: wrappedSubgraph,
        subgraphMetadata: [thisSubgraphMetadata, ...subgraphResult.subgraphMetadata]
    }
}
