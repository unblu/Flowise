import { RunnableConfig } from '@langchain/core/runnables'
import { isGraphInterrupt } from '@langchain/langgraph'
import TurndownService from 'turndown'
import get from 'lodash/get'
import { IReactFlowNode } from '../../../Interface'
import { AgentStateType, NativeGraphBuildContext } from '../state/annotation'
import logger from '../../../utils/logger'
import { lgLog, lgTimer } from '../logging'
import { LogContext } from '../logging/types'
import { Variable } from '../../../database/entities/Variable'
import { getGlobalVariable } from '../../index'
import { convertChatHistoryToText } from 'flowise-components'
import { getWorkspaceSearchOptions } from '../../../unblu/utils/ControllerServiceUtils'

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
 * Flow configuration for $flow.xxx variable resolution
 */
export interface FlowConfig {
    chatflowId?: string
    chatId?: string
    sessionId?: string
    apiMessageId?: string
    state?: Record<string, any>
    [key: string]: any
}

/**
 * Resolves variable references like {{ nodeId }} or {{ nodeId.output.path }} in a value
 *
 * Supported variable patterns:
 * - {{ nodeId }} - resolves to the node's output.content or output.http?.data
 * - {{ nodeId.output.path }} - resolves to a specific path in the node's output
 * - {{ question }} - resolves to the user's question
 * - {{ chat_history }} - resolves to the chat history
 * - {{ file_attachment }} - resolves to uploaded file content
 * - {{ runtime_messages_length }} - resolves to the number of messages
 * - {{ loop_count }} - resolves to the current loop iteration count
 * - {{ current_date_time }} - resolves to the current date/time in ISO format
 * - {{ $flow.state.xxx }} - resolves to a flow state variable
 * - {{ $flow.chatId }} - resolves to the chat ID
 * - {{ $flow.sessionId }} - resolves to the session ID
 * - {{ $flow.chatflowId }} - resolves to the chatflow ID
 * - {{ $flow.overrideConfig.xxx }} - resolves to override config properties
 * - {{ $vars.xxx }} - resolves to a global variable
 * - {{ $form.xxx }} - resolves to a form input value
 * - {{ $iteration }} - resolves to the current iteration value (in loops)
 * - {{ $iteration.xxx }} - resolves to a specific path in the iteration value
 *
 * @param value - The value to resolve variables in (can be string, array, or object)
 * @param nodeOutputs - Map of nodeId to their outputs from previous executions
 * @param flowConfig - Flow configuration (chatId, sessionId, chatflowId, state, etc.)
 * @param question - The user's question
 * @param globalVars - Global variables (from database)
 * @param chatHistory - Chat history as text
 * @param fileAttachment - Uploaded file content as text
 * @param formData - Form input data
 * @param runtimeMessagesLength - Number of messages in the conversation
 * @param loopCount - Current loop iteration count
 * @param iterationContext - Current iteration context (value and index) for loops
 * @param targetNodeId - The node ID where the variable is being resolved (for logging)
 * @param inputField - The input field name (for logging)
 * @param logCtx - Logging context
 * @returns The value with all variables resolved
 */
export function resolveVariables(
    value: any,
    nodeOutputs: Record<string, any>,
    flowConfig?: FlowConfig,
    question?: string,
    globalVars?: Record<string, any>,
    chatHistory?: string,
    fileAttachment?: string,
    formData?: Record<string, any>,
    runtimeMessagesLength?: number,
    loopCount?: number,
    iterationContext?: { value: any; index: number },
    targetNodeId?: string,
    inputField?: string,
    logCtx?: LogContext
): any {
    // Handle arrays recursively
    if (Array.isArray(value)) {
        return value.map((item) => resolveVariables(item, nodeOutputs, flowConfig, question, globalVars, chatHistory, fileAttachment, formData, runtimeMessagesLength, loopCount, iterationContext, targetNodeId, inputField, logCtx))
    }

    // Handle objects recursively
    if (typeof value === 'object' && value !== null) {
        const result: Record<string, any> = {}
        for (const [key, val] of Object.entries(value)) {
            result[key] = resolveVariables(val, nodeOutputs, flowConfig, question, globalVars, chatHistory, fileAttachment, formData, runtimeMessagesLength, loopCount, iterationContext, targetNodeId, key, logCtx)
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

        // Handle question variable (no $ prefix, matches original)
        if (reference === 'question' && question !== undefined) {
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'question',
                question,
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, question)
            continue
        }

        // Handle $flow.state.xxx variables
        if (reference.startsWith('$flow.state.') && flowConfig?.state) {
            const statePath = reference.replace('$flow.state.', '')
            const stateValue = get(flowConfig.state, statePath)
            if (stateValue !== undefined) {
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$flow.state',
                    stateValue,
                    inputField || 'unknown',
                    statePath,
                    logCtx
                )
                const formattedValue = formatValue(stateValue)
                resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                continue
            } else {
                lgLog.vars.unresolved(
                    targetNodeId || 'unknown',
                    match,
                    'state key not found',
                    Object.keys(flowConfig.state || {}),
                    logCtx
                )
            }
        }

        // Handle $flow.xxx variables (chatId, sessionId, chatflowId, apiMessageId, etc.)
        if (reference.startsWith('$flow.') && !reference.startsWith('$flow.state.') && flowConfig) {
            const flowPath = reference.replace('$flow.', '')
            const flowValue = get(flowConfig, flowPath)
            if (flowValue !== undefined) {
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$flow',
                    flowValue,
                    inputField || 'unknown',
                    flowPath,
                    logCtx
                )
                const formattedValue = formatValue(flowValue)
                resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                continue
            } else {
                lgLog.vars.unresolved(
                    targetNodeId || 'unknown',
                    match,
                    '$flow property not found',
                    Object.keys(flowConfig || {}),
                    logCtx
                )
            }
        }

        // Handle $vars.xxx variables (global variables from database)
        if (reference.startsWith('$vars.') && globalVars) {
            const varPath = reference.replace('$vars.', '')
            const varValue = get(globalVars, varPath)
            if (varValue !== undefined) {
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$vars',
                    varValue,
                    inputField || 'unknown',
                    varPath,
                    logCtx
                )
                const formattedValue = formatValue(varValue)
                resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                continue
            } else {
                lgLog.vars.unresolved(
                    targetNodeId || 'unknown',
                    match,
                    'global variable not found',
                    Object.keys(globalVars || {}),
                    logCtx
                )
            }
        }

        // Handle chat_history variable (no $ prefix, matches original)
        if (reference === 'chat_history' && chatHistory !== undefined) {
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'chat_history',
                chatHistory.substring(0, 100) + (chatHistory.length > 100 ? '...' : ''),
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, chatHistory)
            continue
        }

        // Handle file_attachment variable (no $ prefix, matches original)
        if (reference === 'file_attachment' && fileAttachment !== undefined) {
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'file_attachment',
                fileAttachment.substring(0, 100) + (fileAttachment.length > 100 ? '...' : ''),
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, fileAttachment)
            continue
        }

        // Handle $form.xxx variables (form input data)
        if (reference.startsWith('$form.') && formData) {
            const formPath = reference.replace('$form.', '')
            const formValue = get(formData, formPath)
            if (formValue !== undefined) {
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$form',
                    formValue,
                    inputField || 'unknown',
                    formPath,
                    logCtx
                )
                const formattedValue = formatValue(formValue)
                resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                continue
            } else {
                lgLog.vars.unresolved(
                    targetNodeId || 'unknown',
                    match,
                    'form field not found',
                    Object.keys(formData || {}),
                    logCtx
                )
            }
        }

        // Handle runtime_messages_length variable
        if (reference === 'runtime_messages_length' && runtimeMessagesLength !== undefined) {
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'runtime_messages_length',
                runtimeMessagesLength,
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, String(runtimeMessagesLength))
            continue
        }

        // Handle loop_count variable
        if (reference === 'loop_count' && loopCount !== undefined) {
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'loop_count',
                loopCount,
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, String(loopCount))
            continue
        }

        // Handle current_date_time variable
        if (reference === 'current_date_time') {
            const currentDateTime = new Date().toISOString()
            lgLog.vars.resolved(
                targetNodeId || 'unknown',
                match,
                'current_date_time',
                currentDateTime,
                inputField || 'unknown',
                undefined,
                logCtx
            )
            resolvedValue = replaceMatch(resolvedValue, match, currentDateTime)
            continue
        }

        // Handle $iteration and $iteration.xxx variables (for loops)
        if (reference.startsWith('$iteration') && iterationContext && iterationContext.value !== undefined) {
            if (reference === '$iteration') {
                // If it's exactly $iteration, stringify the entire value
                const formattedValue = formatValue(iterationContext.value)
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$iteration',
                    iterationContext.value,
                    inputField || 'unknown',
                    undefined,
                    logCtx
                )
                resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                continue
            } else if (typeof iterationContext.value === 'string') {
                // If iteration value is a string, use it directly
                lgLog.vars.resolved(
                    targetNodeId || 'unknown',
                    match,
                    '$iteration',
                    iterationContext.value,
                    inputField || 'unknown',
                    reference,
                    logCtx
                )
                resolvedValue = replaceMatch(resolvedValue, match, iterationContext.value)
                continue
            } else if (typeof iterationContext.value === 'object') {
                // If iteration value is an object, get the path
                const iterationPath = reference.replace('$iteration.', '')
                const iterationValue = get(iterationContext.value, iterationPath)
                if (iterationValue !== undefined) {
                    const formattedValue = formatValue(iterationValue)
                    lgLog.vars.resolved(
                        targetNodeId || 'unknown',
                        match,
                        '$iteration',
                        iterationValue,
                        inputField || 'unknown',
                        iterationPath,
                        logCtx
                    )
                    resolvedValue = replaceMatch(resolvedValue, match, formattedValue)
                    continue
                }
            }
        }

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

            // Get runtime options from config.configurable (NOT from state, as state is persisted)
            const runtimeOptions = (config?.configurable as any)?.__runtimeOptions || {}

            const nodeData = { ...node.data }
            // Convert HTML markup to plain text in all inputs
            if (nodeData.inputs) {
                nodeData.inputs = convertHtmlToText(nodeData.inputs)
            }

            // Resolve variables like {{ nodeId }}, {{ $flow.xxx }}, {{ $question }}, {{ $vars.xxx }} in inputs
            if (nodeData.inputs) {
                const userQuestion = (state as any).__userInput || ''

                // Build flowConfig with all $flow.xxx properties
                const flowConfig: FlowConfig = {
                    chatflowid: context.chatflowId, // Legacy property (lowercase 'i')
                    chatflowId: context.chatflowId,
                    chatId: runtimeOptions.chatId,
                    sessionId: runtimeOptions.sessionId,
                    apiMessageId: runtimeOptions.apiMessageId,
                    overrideConfig: context.overrideConfig,
                    state: state.state || {}
                }

                // Load global variables from database
                let globalVars: Record<string, any> = {}
                try {
                    const workspaceId = runtimeOptions.workspaceId
                    if (workspaceId && context.appDataSource) {
                        const availableVariables = await context.appDataSource
                            .getRepository(Variable)
                            .findBy(getWorkspaceSearchOptions(workspaceId))
                        globalVars = await getGlobalVariable(context.overrideConfig, availableVariables, [])
                    }
                } catch (error) {
                    // Log but don't fail if variables can't be loaded
                    logger.debug(`Failed to load global variables: ${error}`)
                }

                // Convert chat history to text
                // IMPORTANT: Ensure chatHistoryText is ALWAYS a string (even empty '')
                // This is critical for isEmpty checks in Condition nodes to work correctly
                const chatHistoryMessages = runtimeOptions.pastChatHistory || state.chatHistory || []
                const chatHistoryText = convertChatHistoryToText(chatHistoryMessages) ?? ''

                // Extract file attachment content from uploads
                let fileAttachmentContent = ''
                const uploads = runtimeOptions.uploads || []
                for (const upload of uploads) {
                    if (upload.type === 'file:full' && upload.data) {
                        fileAttachmentContent += `<doc name='${upload.name}'>${upload.data}</doc>\n\n`
                    }
                }

                // Get form data from runtime options or state
                const formData = runtimeOptions.form || (state as any).__formData || {}

                // Get runtime messages length
                const runtimeMessagesLength = state.messages?.length || 0

                // Get loop count for the current node (from __loopCounters in state)
                const loopCounters = (state as any).__loopCounters || {}
                const currentLoopCount = loopCounters[nodeId] || 0

                // Get iteration context for loop iterations (from __iterationContext in state)
                const iterationContext = (state as any).__iterationContext || undefined

                nodeData.inputs = resolveVariables(
                    nodeData.inputs,
                    nodeOutputs,
                    flowConfig,
                    userQuestion,
                    globalVars,
                    chatHistoryText,
                    fileAttachmentContent || undefined,
                    formData,
                    runtimeMessagesLength,
                    currentLoopCount,
                    iterationContext,
                    nodeId,
                    'inputs',
                    logCtx
                )
            }

            // Build input from state
            const input = buildNodeInput(state, node)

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

    // For Start node, pass the user input along with the current state
    // This allows the Start node to merge overrideConfig.startState values
    if (nodeName === 'startAgentflow' || nodeName === 'unbluBotStartAgentflow') {
        return {
            question: (state as any).__userInput || '',
            __userInput: (state as any).__userInput || '',
            state: state.state || {}
        }
    }

    // For other nodes, pass the full state
    return {
        messages: state.messages,
        state: state.state,
        __userInput: (state as any).__userInput
    }
}
