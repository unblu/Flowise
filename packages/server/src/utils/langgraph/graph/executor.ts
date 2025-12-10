import { MemorySaver } from '@langchain/langgraph'
import { RunnableConfig } from '@langchain/core/runnables'
import { AgentFlowState } from '../state/schema'
import { AgentFlowGraphBuilder, GraphBuildContext } from './builder'
import logger from '../../../utils/logger'
import { v4 as uuidv4 } from 'uuid'
import { IAgentflowExecutedData } from '../../../Interface'
import { INodeExecutionData } from 'flowise-components'

/**
 * Options for executing an agentflow
 */
export interface ExecuteAgentFlowOptions {
    question: string
    chatId?: string
    sessionId?: string
    overrideConfig?: Record<string, any>
    humanInput?: {
        startNodeId: string
        feedback: string
        action?: string
    }
    streaming?: boolean
    threadId?: string
    checkpointId?: string
}

/**
 * Result of agentflow execution
 */
export interface AgentFlowExecutionResult {
    output: any
    executionId: string
    sessionId: string
    chatId: string
    executedData: IAgentflowExecutedData[]
    state: Record<string, any>
    chatHistory: any[]
    resultCode?: string
    humanInputAction?: any
    error?: {
        message: string
        nodeId: string
        stack?: string
    }
}

/**
 * Executor for running LangGraph-based AgentFlows
 */
export class AgentFlowExecutor {
    private checkpointer: MemorySaver
    private graphCache: Map<string, any>

    constructor() {
        // Initialize memory checkpointer (will be replaced with PostgreSQL later)
        this.checkpointer = new MemorySaver()
        this.graphCache = new Map()
    }

    /**
     * Execute an agentflow using LangGraph
     */
    async execute(context: GraphBuildContext, options: ExecuteAgentFlowOptions): Promise<AgentFlowExecutionResult> {
        const { question, chatId, sessionId, overrideConfig, humanInput, streaming, threadId, checkpointId } = options

        try {
            // Generate IDs
            const executionId = uuidv4()
            const actualSessionId = sessionId || uuidv4()
            const actualChatId = chatId || uuidv4()
            const actualThreadId = threadId || actualSessionId

            logger.info(
                `[LangGraph] Starting agentflow execution: chatflowId=${context.chatflowId}, executionId=${executionId}, threadId=${actualThreadId}`
            )

            // Build or retrieve cached graph
            const graph = await this.getOrBuildGraph(context)

            // Compile graph with checkpointer
            const compiledGraph = graph.compile({
                checkpointer: this.checkpointer
            })

            // Prepare initial state
            const initialState: Partial<AgentFlowState> = {
                input: question,
                sessionId: actualSessionId,
                chatId: actualChatId,
                executionId: executionId,
                overrideConfig: overrideConfig || {},
                executionTrace: [],
                state: {},
                chatHistory: [],
                form: {},
                loopCounters: {},
                humanInputPending: false,
                humanInputAction: null,
                error: null
            }

            // Configure execution
            const config: RunnableConfig = {
                configurable: {
                    thread_id: actualThreadId
                },
                recursionLimit: 100 // Max number of steps
            }

            // If resuming from human input, load checkpoint and continue
            if (humanInput && checkpointId) {
                logger.debug(`[LangGraph] Resuming from checkpoint: ${checkpointId}`)
                // Add human input to state
                initialState.input = humanInput.feedback
                initialState.humanInputPending = false
            }

            let finalState: AgentFlowState | null = null

            if (streaming) {
                // Stream execution
                const stream = await compiledGraph.stream(initialState, config)

                for await (const chunk of stream) {
                    logger.debug(`[LangGraph] Stream chunk:`, JSON.stringify(chunk, null, 2))
                    // Handle streaming updates
                    // For now, just collect the final state
                    if (chunk && typeof chunk === 'object') {
                        const keys = Object.keys(chunk)
                        if (keys.length > 0) {
                            finalState = chunk[keys[0]] as AgentFlowState
                        }
                    }
                }
            } else {
                // Non-streaming execution
                finalState = await compiledGraph.invoke(initialState, config)
            }

            if (!finalState) {
                throw new Error('Execution completed but no final state was returned')
            }

            logger.info(`[LangGraph] Execution completed: executionId=${executionId}, status=${finalState.error ? 'ERROR' : 'SUCCESS'}`)

            // Convert execution trace to legacy format
            const executedData = this.convertExecutionTrace(finalState.executionTrace)

            // Prepare result
            const result: AgentFlowExecutionResult = {
                output: finalState.output,
                executionId,
                sessionId: actualSessionId,
                chatId: actualChatId,
                executedData,
                state: finalState.state,
                chatHistory: finalState.chatHistory,
                resultCode: finalState.resultCode || undefined,
                humanInputAction: finalState.humanInputAction || undefined,
                error: finalState.error || undefined
            }

            return result
        } catch (error: any) {
            logger.error(`[LangGraph] Execution failed:`, error)

            throw error
        }
    }

    /**
     * Get or build graph (with caching)
     */
    private async getOrBuildGraph(context: GraphBuildContext): Promise<any> {
        const cacheKey = `${context.chatflowId}_${JSON.stringify(context.flowData)}`

        if (this.graphCache.has(cacheKey)) {
            logger.debug(`[LangGraph] Using cached graph for chatflow ${context.chatflowId}`)
            return this.graphCache.get(cacheKey)
        }

        logger.debug(`[LangGraph] Building new graph for chatflow ${context.chatflowId}`)

        const builder = new AgentFlowGraphBuilder(context.componentNodes)
        const graph = await builder.buildGraph(context)

        // Cache the graph
        this.graphCache.set(cacheKey, graph)

        return graph
    }

    /**
     * Convert LangGraph execution trace to legacy IAgentflowExecutedData format
     */
    private convertExecutionTrace(executionTrace: any[]): IAgentflowExecutedData[] {
        return executionTrace.map((node) => ({
            nodeLabel: node.nodeLabel,
            nodeId: node.nodeId,
            executionNodeId: node.executionNodeId,
            data: {
                id: node.nodeId,
                input: node.data.input,
                output: node.data.output,
                state: node.data.state,
                chatHistory: node.data.chatHistory,
                usedTools: node.data.usedTools || [],
                sourceDocuments: node.data.sourceDocuments || [],
                artifacts: node.data.artifacts || []
            } as INodeExecutionData,
            previousNodeIds: node.previousNodeIds,
            status: node.status
        }))
    }

    /**
     * Clear graph cache (useful for development/testing)
     */
    clearCache(): void {
        this.graphCache.clear()
        logger.debug('[LangGraph] Graph cache cleared')
    }

    /**
     * Get checkpoint state for a thread
     */
    async getCheckpoint(threadId: string): Promise<any> {
        // MemorySaver doesn't expose checkpoints directly
        // This will be implemented when we switch to PostgreSQL checkpointer
        logger.warn('[LangGraph] getCheckpoint not implemented for MemorySaver')
        return null
    }
}

/**
 * Singleton instance
 */
let executorInstance: AgentFlowExecutor | null = null

/**
 * Get or create executor instance
 */
export function getExecutor(): AgentFlowExecutor {
    if (!executorInstance) {
        executorInstance = new AgentFlowExecutor()
    }
    return executorInstance
}

/**
 * Main entry point for executing agentflows with LangGraph
 */
export async function executeAgentFlowLangGraph(
    context: GraphBuildContext,
    options: ExecuteAgentFlowOptions
): Promise<AgentFlowExecutionResult> {
    const executor = getExecutor()
    return executor.execute(context, options)
}
