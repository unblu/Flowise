import { RunnableConfig } from '@langchain/core/runnables'
import { isGraphInterrupt } from '@langchain/langgraph'
import TurndownService from 'turndown'
import get from 'lodash/get'
import { IReactFlowNode } from '../../../Interface'
import { AgentStateType, NativeGraphBuildContext } from '../state/annotation'
import logger from '../../../utils/logger'
import { lgLog, lgTimer } from '../logging'
import { LogContext } from '../logging/types'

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
 * Resolves variable references like {{ nodeId }} or {{ nodeId.output.path }} in a value
 *
 * Supported variable patterns:
 * - {{ nodeId }} - resolves to the node's output.content or output.http?.data
 * - {{ nodeId.output.path }} - resolves to a specific path in the node's output
 *
 * @param value - The value to resolve variables in (can be string, array, or object)
 * @param nodeOutputs - Map of nodeId to their outputs from previous executions
 * @param targetNodeId - The node ID where the variable is being resolved (for logging)
 * @param inputField - The input field name (for logging)
 * @param logCtx - Logging context
 * @returns The value with all variables resolved
 */
function resolveVariables(
    value: any,
    nodeOutputs: Record<string, any>,
    targetNodeId?: string,
    inputField?: string,
    logCtx?: LogContext
): any {
    // Handle arrays recursively
    if (Array.isArray(value)) {
        return value.map((item) => resolveVariables(item, nodeOutputs, targetNodeId, inputField, logCtx))
    }

    // Handle objects recursively
    if (typeof value === 'object' && value !== null) {
        const result: Record<string, any> = {}
        for (const [key, val] of Object.entries(value)) {
            result[key] = resolveVariables(val, nodeOutputs, targetNodeId, key, logCtx)
        }
        return result
    }

    // Only process strings
    if (typeof value !== 'string') {
        return value
    }

    // Find all {{ }} patterns
    const matches = value.match(/{{(.*?)}}/g)
    if (!matches) {
        return value
    }

    let resolvedValue = value
    for (const match of matches) {
        // Remove {{ }} and trim whitespace
        // Also handle escaped underscores from TurndownService (e.g., nodeId\_0 -> nodeId_0)
        const reference = match.replace(/[{}]/g, '').trim().replace(/\\_/g, '_')

        // Check if it's a node output reference like `nodeId.output.path`
        const outputMatch = reference.match(/^(.*?)\.output\.(.+)$/)
        if (outputMatch) {
            const [, nodeIdPart, outputPath] = outputMatch
            const cleanNodeId = nodeIdPart.replace('\\', '')
            const nodeData = nodeOutputs[cleanNodeId]

            if (nodeData?.output && outputPath.trim()) {
                const variableValue = get(nodeData.output, outputPath)
                if (variableValue !== undefined) {
                    lgLog.vars.resolved(
                        targetNodeId || 'unknown',
                        match,
                        cleanNodeId,
                        variableValue,
                        inputField || 'unknown',
                        outputPath,
                        logCtx
                    )
                    const formattedValue = formatValue(variableValue)
                    resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                    continue
                }
            }
        }

        // Simple node reference like {{ nodeId }} - get the output content
        const cleanNodeId = reference.replace('\\', '')
        const nodeData = nodeOutputs[cleanNodeId]

        if (nodeData) {
            // Get output value - try content first, then http.data, then the whole output
            const nodeOutput = nodeData.output
            let actualValue: any

            if (typeof nodeOutput === 'string') {
                actualValue = nodeOutput
            } else if (nodeOutput?.content !== undefined) {
                actualValue = nodeOutput.content
            } else if (nodeOutput?.http?.data !== undefined) {
                actualValue = nodeOutput.http.data
            } else {
                actualValue = nodeOutput
            }

            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                cleanNodeId,
                actualValue,
                inputField || 'unknown',
                undefined,
                logCtx
            )
            const formattedValue = formatValue(actualValue)
            resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
        } else {
            lgLog.vars.unresolved(
                targetNodeId || 'unknown',
                match,
                'node not found in outputs',
                Object.keys(nodeOutputs),
                logCtx
            )
        }
    }

    return resolvedValue
}

/**
 * Format a value for string interpolation
 * Arrays and objects are JSON stringified, others are converted to string
 */
function formatValue(value: any): string {
    if (value === null || value === undefined) {
        return ''
    }
    if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
        return JSON.stringify(value)
    }
    return String(value)
}

/**
 * Replace a match in a string, handling the case where the entire string is the match
 */
function replaceMatch(resolvedValue: string, match: string, formattedValue: string): string {
    if (resolvedValue === match) {
        return formattedValue
    }
    return resolvedValue.replace(match, formattedValue)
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
    const nodeLabel = node.data.label

    // Get the component metadata from componentNodes (loaded by NodesPool at startup)
    const component = context.componentNodes[nodeName]
    if (!component) {
        throw new Error(`Node type "${nodeName}" not found in component registry`)
    }

    // Use require() instead of dynamic import() - the module is already cached by Node.js
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const nodeModule = require(component.filePath)
    const nodeInstance = new nodeModule.nodeClass()

    // Return the state function (LangGraph passes state as first arg, config as second)
    return async (state: AgentStateType, config?: RunnableConfig): Promise<Partial<AgentStateType>> => {
        // Create log context
        const logCtx: LogContext = {
            threadId: config?.configurable?.thread_id as string,
            chatflowId: context.chatflowId
        }

        const nodeTimer = lgTimer.start(nodeId)

        try {
            // Log node start
            lgLog.exec.nodeStart(nodeId, nodeName, nodeLabel || nodeId, state, undefined, undefined, logCtx)

            // Get previous node outputs for variable resolution
            const nodeOutputs = (state as any).__nodeOutputs || {}

            // Count variables to resolve
            const variableCount = JSON.stringify(node.data.inputs || {}).match(/{{.*?}}/g)?.length || 0
            if (variableCount > 0) {
                lgLog.vars.resolveStart(nodeId, Object.keys(node.data.inputs || {}), variableCount, logCtx)
            }

            const nodeData = { ...node.data }
            // Convert HTML markup to plain text in all inputs
            if (nodeData.inputs) {
                nodeData.inputs = convertHtmlToText(nodeData.inputs)
            }

            // Resolve variables like {{ nodeId }} in inputs using outputs from previous nodes
            if (nodeData.inputs) {
                nodeData.inputs = resolveVariables(nodeData.inputs, nodeOutputs, nodeId, 'inputs', logCtx)
            }

            // Build input from state
            const input = buildNodeInput(state, node)

            // Get runtime options from config.configurable (NOT from state, as state is persisted)
            const runtimeOptions = (config?.configurable as any)?.__runtimeOptions || {}

            // Execute the node with full options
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

            // Build state update
            const stateUpdate: any = {
                messages: result.messages || [],
                state: result.state || {},
                __nodeOutputs: { [nodeId]: result },
                // Include node metadata for logging in streaming
                __nodeType: nodeName,
                __nodeName: nodeLabel || nodeId,
                ...result
            }

            // Log node complete
            const duration = nodeTimer.stop()
            lgLog.exec.nodeComplete(nodeId, nodeName, nodeLabel || nodeId, duration, result, logCtx)
            lgLog.perf.nodeTiming(nodeId, nodeName, duration, logCtx)

            return stateUpdate
        } catch (error: any) {
            // IMPORTANT: GraphInterrupt must be re-thrown to properly pause execution
            // This is thrown by nodes that call interrupt() for human-in-the-loop
            if (isGraphInterrupt(error)) {
                throw error
            }
            const duration = nodeTimer.stop()
            lgLog.exec.nodeError(nodeId, nodeName, nodeLabel || nodeId, error, duration, logCtx)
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
