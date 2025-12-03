import { RunnableConfig } from '@langchain/core/runnables'
import TurndownService from 'turndown'
import { IReactFlowNode } from '../../../Interface'
import { AgentStateType, NativeGraphBuildContext } from '../state/annotation'
import logger from '../../../utils/logger'

/**
 * Converts HTML to plain text/markdown using TurndownService
 * This is needed because the UI editor stores values with HTML markup
 */
function convertHtmlToText(value: any): any {
    if (typeof value === 'string' && (value.includes('<') || value.includes('>'))) {
        const turndownService = new TurndownService()
        let converted = turndownService.turndown(value)
        // After conversion, replace any escaped underscores with regular underscores
        converted = converted.replace(/\\_/g, '_')
        return converted
    }
    if (Array.isArray(value)) {
        return value.map(convertHtmlToText)
    }
    if (typeof value === 'object' && value !== null) {
        const result: Record<string, any> = {}
        for (const [key, val] of Object.entries(value)) {
            result[key] = convertHtmlToText(val)
        }
        return result
    }
    return value
}

/**
 * Creates a node function that can be added to a LangGraph StateGraph
 *
 * This factory function:
 * 1. Loads the component module
 * 2. Creates a node instance
 * 3. Returns an async function that executes the node and returns state updates
 *
 * IMPORTANT: Runtime options (sseStreamer, appDataSource, etc.) are passed via
 * config.configurable.__runtimeOptions, NOT via state, because they contain
 * non-serializable objects that would corrupt the checkpoint.
 *
 * @param node - The ReactFlow node definition
 * @param context - The graph build context with dependencies
 * @returns An async function compatible with LangGraph's addNode()
 */
export async function createNodeFunction(
    node: IReactFlowNode,
    context: NativeGraphBuildContext
): Promise<(state: AgentStateType, config?: RunnableConfig) => Promise<Partial<AgentStateType>>> {
    const nodeName = node.data.name
    const nodeId = node.id

    logger.info(`[NodeFactory] Creating node function for ${nodeId} (${nodeName})`)

    // Get the component metadata from componentNodes (loaded by NodesPool at startup)
    const component = context.componentNodes[nodeName]
    if (!component) {
        logger.error(`[NodeFactory] Node type "${nodeName}" not found in component registry!`)
        logger.error(`[NodeFactory] Available node types: ${Object.keys(context.componentNodes).slice(0, 20).join(', ')}...`)
        throw new Error(`Node type "${nodeName}" not found in component registry`)
    }
    logger.info(`[NodeFactory]   Component found at: ${component.filePath}`)

    // Use require() instead of dynamic import() - the module is already cached by Node.js
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeModule = require(component.filePath)
    const nodeInstance = new nodeModule.nodeClass()
    logger.info(`[NodeFactory]   Node instance created`)

    // Return the state function (LangGraph passes state as first arg, config as second)
    return async (state: AgentStateType, config?: RunnableConfig): Promise<Partial<AgentStateType>> => {
        try {
            logger.info(`[NodeFactory] ========== NODE EXECUTION: ${nodeId} (${nodeName}) ==========`)
            logger.info(`[NodeFactory] Input state keys: ${Object.keys(state).join(', ')}`)
            logger.info(`[NodeFactory] Input state.messages count: ${state.messages?.length || 0}`)
            logger.info(`[NodeFactory] Input state.state: ${JSON.stringify(state.state || {}).substring(0, 200)}...`)
            logger.info(`[NodeFactory] Input state.__userInput: ${String((state as any).__userInput || '').substring(0, 50)}...`)

            const nodeData = { ...node.data }
            // Convert HTML markup to plain text in all inputs (the UI editor stores values with HTML)
            if (nodeData.inputs) {
                nodeData.inputs = convertHtmlToText(nodeData.inputs)
            }
            logger.info(`[NodeFactory] Node data inputs: ${JSON.stringify(nodeData.inputs || {}).substring(0, 300)}...`)

            // Build input from state
            logger.info(`[NodeFactory] Building node input...`)
            const input = buildNodeInput(state, node)
            logger.info(`[NodeFactory] Node input type: ${typeof input}`)
            logger.info(`[NodeFactory] Node input: ${JSON.stringify(input, null, 2).substring(0, 300)}...`)

            // Get runtime options from config.configurable (NOT from state, as state is persisted)
            // Runtime options contain non-serializable objects like sseStreamer, appDataSource, etc.
            const runtimeOptions = (config?.configurable as any)?.__runtimeOptions || {}
            logger.info(`[NodeFactory] Runtime options keys: ${Object.keys(runtimeOptions).join(', ')}`)

            // Execute the node with full options
            logger.info(`[NodeFactory] Calling nodeInstance.run()...`)
            const result = await nodeInstance.run(nodeData, input, {
                // Static context options
                appDataSource: context.appDataSource,
                databaseEntities: context.databaseEntities,
                componentNodes: context.componentNodes,
                chatflowId: context.chatflowId,
                cachePool: context.cachePool,
                overrideConfig: context.overrideConfig || {},
                // Runtime options from state
                chatId: runtimeOptions.chatId,
                sessionId: runtimeOptions.sessionId,
                sseStreamer: runtimeOptions.sseStreamer,
                abortController: runtimeOptions.abortController,
                uploads: runtimeOptions.uploads,
                pastChatHistory: runtimeOptions.pastChatHistory,
                prependedChatHistory: runtimeOptions.prependedChatHistory,
                baseURL: runtimeOptions.baseURL,
                orgId: runtimeOptions.orgId,
                workspaceId: runtimeOptions.workspaceId,
                analyticHandlers: runtimeOptions.analyticHandlers
            })
            logger.info(`[NodeFactory] nodeInstance.run() completed`)
            logger.info(`[NodeFactory] Result type: ${typeof result}`)
            logger.info(`[NodeFactory] Result keys: ${Object.keys(result || {}).join(', ')}`)
            logger.info(`[NodeFactory] Result: ${JSON.stringify(result, null, 2).substring(0, 500)}...`)

            // Return state update with full node result
            // Note: Interrupt nodes (like HumanInput) now call interrupt() directly,
            // so they will throw GraphInterrupt and never reach this point on first execution.
            // On resume, they return normally with the result.
            //
            // We spread the full result to preserve all data (input, output, raw, state, etc.)
            // that the UI Execution page needs to display. LangGraph passes this to the stream
            // listener which captures it in NodeStatusStreamer.
            const stateUpdate: any = {
                messages: result.messages || [],
                state: result.state || {},
                // Spread full result so Execution page has access to input, raw, output, etc.
                ...result
            }

            logger.info(`[NodeFactory] Returning state update:`)
            logger.info(`[NodeFactory]   messages count: ${stateUpdate.messages?.length || 0}`)
            logger.info(`[NodeFactory]   state keys: ${Object.keys(stateUpdate.state || {}).join(', ')}`)
            logger.info(`[NodeFactory]   output: ${String(stateUpdate.output).substring(0, 100)}...`)
            logger.info(`[NodeFactory] ========== NODE EXECUTION END: ${nodeId} ==========`)

            return stateUpdate
        } catch (error: any) {
            logger.error(`[NodeFactory] ========== NODE EXECUTION FAILED: ${nodeId} ==========`)
            logger.error(`[NodeFactory] Error message: ${error.message}`)
            logger.error(`[NodeFactory] Error stack: ${error.stack}`)
            throw error
        }
    }
}

/**
 * Builds input for a node from the current state
 *
 * @param state - The current LangGraph state
 * @param node - The node definition
 * @returns The input object to pass to the node's run() method
 */
export function buildNodeInput(state: AgentStateType, node: IReactFlowNode): any {
    const nodeName = node.data.name

    // For Start node, we need the initial user input
    if (nodeName === 'startAgentflow') {
        return (state as any).__userInput || ''
    }

    // For other nodes, pass the full state
    return {
        messages: state.messages,
        state: state.state,
        __userInput: (state as any).__userInput
    }
}
