import { Command } from '@langchain/langgraph'
import { RunnableConfig } from '@langchain/core/runnables'
import { v4 as uuidv4 } from 'uuid'
import logger from '../../../utils/logger'

// Import from modular files
import { NativeLangGraphBuilder } from './nativeBuilder'
import { NativeGraphBuildContext, AgentStateType } from '../state/annotation'
import { ExecuteNativeFlowOptions, NativeFlowExecutionResult } from '../execution/types'
import {
    getCachedThreadId,
    removeCachedThreadId,
    getCachedGraph,
    cacheGraph,
    hasGraphCached,
    clearGraphCache
} from '../execution/graphCache'
import { NodeStatusStreamer, buildNodeMetadataMap } from '../streaming/nodeStatusStreamer'
import { checkForInterrupt, handleInterrupt, handleSuccess } from '../execution/interruptHandler'
import { getCheckpointer } from '../checkpointer'

// Re-export types for convenience
export { ExecuteNativeFlowOptions, NativeFlowExecutionResult } from '../execution/types'

/**
 * Executor for native LangGraph workflows
 *
 * This executor handles:
 * - Graph compilation and caching
 * - Initial execution and resume from interrupt
 * - Streaming node status to UI
 * - Interrupt detection and handling
 */
export class NativeLangGraphExecutor {
    private graphBuilder: NativeLangGraphBuilder

    constructor(componentNodes: any) {
        this.graphBuilder = new NativeLangGraphBuilder(componentNodes)
    }

    /**
     * Execute a native LangGraph workflow
     */
    async execute(context: NativeGraphBuildContext, options: ExecuteNativeFlowOptions): Promise<NativeFlowExecutionResult> {
        const { question, chatId, sessionId, sseStreamer, streaming, humanInput } = options
        const { chatflowId } = context

        const executionId = uuidv4()
        const actualChatId = chatId || uuidv4()
        const actualSessionId = sessionId || uuidv4()

        // Determine threadId based on whether this is a resume or new execution
        const actualThreadId = this.resolveThreadId(actualChatId, executionId, humanInput, options.threadId)

        logger.info(`[LangGraph] ========== EXECUTION START ==========`)
        logger.info(`[LangGraph] chatflowId: ${chatflowId}`)
        logger.info(`[LangGraph] chatId: ${actualChatId}`)
        logger.info(`[LangGraph] sessionId: ${actualSessionId}`)
        logger.info(`[LangGraph] threadId: ${actualThreadId}`)
        logger.info(`[LangGraph] streaming: ${streaming}`)
        logger.info(`[LangGraph] isResume: ${!!humanInput}`)
        logger.info(`[LangGraph] question: ${question?.substring(0, 100)}...`)

        try {
            // Get or build and compile the graph
            logger.info(`[LangGraph] Step 1: Getting or building compiled graph...`)
            const compiledGraph = await this.getOrBuildCompiledGraph(context)
            logger.info(`[LangGraph] Step 1: Graph compiled successfully`)

            // Build node metadata map for UI streaming
            logger.info(`[LangGraph] Step 2: Building node metadata map...`)
            const nodeMetadataMap = buildNodeMetadataMap(context.flowData.nodes, context.flowData.edges)
            logger.info(`[LangGraph] Step 2: Node metadata map built with ${Object.keys(nodeMetadataMap).length} nodes`)

            // Prepare config
            const config: RunnableConfig = {
                configurable: { thread_id: actualThreadId }
            }
            logger.info(`[LangGraph] Step 3: Config prepared with thread_id: ${actualThreadId}`)

            // Create streamer if SSE is available
            const streamer = sseStreamer ? new NodeStatusStreamer(sseStreamer, actualChatId, nodeMetadataMap) : undefined
            logger.info(`[LangGraph] Step 4: Streamer created: ${!!streamer}`)

            // Build runtime options to pass to nodes
            const runtimeOptions = {
                chatId: actualChatId,
                sessionId: actualSessionId,
                chatflowId,
                sseStreamer,
                abortController: options.abortController,
                uploads: options.uploads,
                pastChatHistory: options.pastChatHistory,
                prependedChatHistory: options.prependedChatHistory,
                baseURL: options.baseURL,
                orgId: options.orgId,
                workspaceId: options.workspaceId,
                analyticHandlers: options.analyticHandlers,
                componentNodes: context.componentNodes,
                appDataSource: context.appDataSource,
                databaseEntities: context.databaseEntities,
                cachePool: context.cachePool
            }
            logger.info(`[LangGraph] Step 5: Runtime options built`)

            // Compute terminal node IDs from flow data (nodes with no outgoing edges)
            // This determines which nodes should stream their output to the UI
            logger.info(`[LangGraph] Step 5.5: Computing terminal node IDs...`)
            const terminalNodeIds = this.computeTerminalNodeIds(context.flowData.nodes, context.flowData.edges)

            // Execute the graph
            logger.info(`[LangGraph] Step 6: Starting graph execution (humanInput=${!!humanInput}, streaming=${streaming})...`)
            const executionResult = humanInput
                ? await this.executeResume(compiledGraph, config, humanInput, streaming, streamer, runtimeOptions, terminalNodeIds)
                : await this.executeInitial(compiledGraph, config, question, streaming, streamer, runtimeOptions, terminalNodeIds)

            const { state: finalState, interruptData } = executionResult
            logger.info(`[LangGraph] Step 6: Graph execution completed`)
            logger.info(`[LangGraph] Final state: ${JSON.stringify(finalState, null, 2).substring(0, 500)}...`)
            logger.info(`[LangGraph] Step 6: Has interruptData from streaming: ${!!interruptData}`)

            // Check for interrupt and handle result
            logger.info(`[LangGraph] Step 7: Checking for interrupts...`)

            let isInterrupted = false
            let interruptPayload: any = undefined

            // For streaming mode, we detect interrupts inline via __interrupt__ in the stream
            // This avoids the getState() error that occurs with MemorySaver
            if (streaming && interruptData) {
                logger.info(`[LangGraph] Step 7: Using interrupt data from streaming`)
                isInterrupted = true
                // interruptData is an array of interrupt objects from LangGraph
                // Extract the interrupt value from the first interrupt
                if (Array.isArray(interruptData) && interruptData.length > 0) {
                    interruptPayload = interruptData[0].value
                    logger.info(`[LangGraph] Step 7: Interrupt payload: ${JSON.stringify(interruptPayload, null, 2).substring(0, 300)}...`)
                } else {
                    interruptPayload = interruptData
                }
            } else if (!streaming) {
                // For non-streaming mode, we need to use getState() to check for interrupts
                logger.info(`[LangGraph] Step 7: Using getState() for non-streaming interrupt check`)
                logger.info(`[LangGraph] Step 7: Config thread_id=${config.configurable?.thread_id}`)

                try {
                    const graphState = await compiledGraph.getState(config)
                    logger.info(`[LangGraph] Step 7: Got graph state successfully`)
                    const interruptCheck = checkForInterrupt(graphState)
                    isInterrupted = interruptCheck.isInterrupted
                    interruptPayload = interruptCheck.interruptPayload
                } catch (getStateError: any) {
                    logger.warn(`[LangGraph] Step 7: Could not get state for interrupt check: ${getStateError.message}`)
                    // If we can't get state in non-streaming mode, assume no interrupt
                }
            }

            logger.info(`[LangGraph] Step 7: isInterrupted=${isInterrupted}`)

            if (isInterrupted) {
                logger.info(`[LangGraph] Step 8: Handling interrupt...`)
                return handleInterrupt(interruptPayload, finalState, executionId, actualSessionId, actualChatId, actualThreadId, streamer)
            }

            logger.info(`[LangGraph] Step 8: Handling success...`)
            logger.info(`[LangGraph] ========== EXECUTION END ==========`)
            return handleSuccess(finalState, executionId, actualSessionId, actualChatId, actualThreadId, streamer)
        } catch (error: any) {
            logger.error(`[LangGraph] ========== EXECUTION FAILED ==========`)
            logger.error(`[LangGraph] Error message: ${error.message}`)
            logger.error(`[LangGraph] Error stack: ${error.stack}`)

            if (sseStreamer) {
                sseStreamer.streamAgentFlowEvent(actualChatId, 'ERROR')
            }

            throw new Error(`LangGraph execution failed: ${error.message}`)
        }
    }

    /**
     * Resolve the threadId for this execution
     */
    private resolveThreadId(chatId: string, executionId: string, humanInput: any, providedThreadId?: string): string {
        if (humanInput) {
            // Resume: Look up the threadId from the interrupted execution
            const cachedThreadId = getCachedThreadId(chatId)
            if (cachedThreadId) {
                removeCachedThreadId(chatId)
                return cachedThreadId
            }
            // Fallback
            return providedThreadId || chatId
        }

        // New execution: generate unique threadId
        return `${chatId}-${executionId}`
    }

    /**
     * Compute terminal node IDs from flow data
     * Terminal nodes are nodes that have no outgoing edges
     */
    private computeTerminalNodeIds(nodes: any[], edges: any[]): Set<string> {
        const nodeIdsWithOutgoingEdges = new Set(edges.map((edge: any) => edge.source))
        const terminalNodes = nodes.filter((node: any) => !nodeIdsWithOutgoingEdges.has(node.id))
        const terminalNodeIds = new Set(terminalNodes.map((node: any) => node.id))
        logger.info(`[LangGraph] computeTerminalNodeIds: Found ${terminalNodeIds.size} terminal nodes: ${Array.from(terminalNodeIds).join(', ')}`)
        return terminalNodeIds
    }

    /**
     * Execute initial graph invocation
     *
     * Returns an object with:
     * - state: The final state
     * - interruptData: Interrupt data if detected during streaming (undefined otherwise)
     */
    private async executeInitial(
        compiledGraph: any,
        config: RunnableConfig,
        question: string,
        streaming: boolean | undefined,
        streamer?: NodeStatusStreamer,
        runtimeOptions?: Record<string, any>,
        terminalNodeIds?: Set<string>
    ): Promise<{ state: any; interruptData?: any }> {
        logger.info(`[LangGraph] executeInitial: Building initial state...`)
        // IMPORTANT: Do NOT include __runtimeOptions in state - it contains non-serializable objects
        // (sseStreamer, appDataSource, etc.) that would corrupt the checkpoint.
        // Instead, runtime options are passed via config.configurable.__runtimeOptions
        const initialState: Partial<AgentStateType> = {
            messages: [],
            state: {},
            __userInput: question
        } as any
        logger.info(`[LangGraph] executeInitial: Initial state built`)
        logger.info(`[LangGraph] executeInitial: __userInput=${question?.substring(0, 50)}...`)
        logger.info(`[LangGraph] executeInitial: runtimeOptions keys=${Object.keys(runtimeOptions || {}).join(', ')}`)

        // Add runtime options to config.configurable (not persisted to checkpoint)
        const configWithRuntime: RunnableConfig = {
            ...config,
            configurable: {
                ...config.configurable,
                __runtimeOptions: runtimeOptions || {}
            }
        }

        if (streaming && streamer) {
            logger.info(`[LangGraph] executeInitial: Starting streaming execution...`)
            streamer.streamStart()
            return this.executeWithStreaming(compiledGraph, initialState, configWithRuntime, streamer, terminalNodeIds || new Set())
        }

        logger.info(`[LangGraph] executeInitial: Starting non-streaming invoke...`)
        const result = await compiledGraph.invoke(initialState, configWithRuntime)
        logger.info(`[LangGraph] executeInitial: Non-streaming invoke completed`)
        // Non-streaming doesn't detect interrupts inline, return state only
        return { state: result }
    }

    /**
     * Execute resume from interrupt
     *
     * Returns an object with:
     * - state: The final state
     * - interruptData: Interrupt data if detected during streaming (undefined otherwise)
     */
    private async executeResume(
        compiledGraph: any,
        config: RunnableConfig,
        humanInput: any,
        streaming: boolean | undefined,
        streamer?: NodeStatusStreamer,
        runtimeOptions?: Record<string, any>,
        terminalNodeIds?: Set<string>
    ): Promise<{ state: any; interruptData?: any }> {
        logger.info(`[LangGraph] executeResume: Resuming from interrupt`)
        logger.info(`[LangGraph] executeResume: humanInput=${JSON.stringify(humanInput).substring(0, 200)}`)
        logger.info(`[LangGraph] executeResume: thread_id=${config?.configurable?.thread_id}`)
        logger.info(`[LangGraph] executeResume: runtimeOptions keys=${Object.keys(runtimeOptions || {}).join(', ')}`)

        // Debug: Check if checkpoint exists before resuming
        if (compiledGraph.checkpointer && 'storage' in compiledGraph.checkpointer) {
            const storage = (compiledGraph.checkpointer as any).storage
            const writes = (compiledGraph.checkpointer as any).writes
            const threadId = config?.configurable?.thread_id
            logger.info(`[LangGraph] executeResume: Checkpointer storage keys: ${JSON.stringify(Object.keys(storage))}`)
            logger.info(`[LangGraph] executeResume: Checkpointer writes keys: ${JSON.stringify(Object.keys(writes || {}))}`)
            logger.info(`[LangGraph] executeResume: Looking for thread: ${threadId}`)
            const threadStorage = storage[threadId]
            logger.info(`[LangGraph] executeResume: Thread storage exists: ${!!threadStorage}`)
            if (threadStorage) {
                logger.info(`[LangGraph] executeResume: Thread storage namespaces: ${JSON.stringify(Object.keys(threadStorage))}`)
                const namespaceStorage = threadStorage['']
                if (namespaceStorage) {
                    const checkpointIds = Object.keys(namespaceStorage)
                    logger.info(`[LangGraph] executeResume: Checkpoint IDs: ${JSON.stringify(checkpointIds)}`)

                    // Inspect the latest checkpoint structure
                    if (checkpointIds.length > 0) {
                        const latestId = checkpointIds[checkpointIds.length - 1]
                        const latestCheckpoint = namespaceStorage[latestId]
                        logger.info(`[LangGraph] executeResume: Latest checkpoint ID: ${latestId}`)
                        logger.info(`[LangGraph] executeResume: Latest checkpoint type: ${Array.isArray(latestCheckpoint) ? 'array' : typeof latestCheckpoint}`)
                        logger.info(`[LangGraph] executeResume: Latest checkpoint keys: ${JSON.stringify(Object.keys(latestCheckpoint || {}))}`)

                        // If it's an array, the structure is [checkpoint, metadata, parentCheckpointId]
                        if (Array.isArray(latestCheckpoint)) {
                            logger.info(`[LangGraph] executeResume: Checkpoint is an array with ${latestCheckpoint.length} elements`)
                            logger.info(`[LangGraph] executeResume: FULL CHECKPOINT DATA:`)
                            logger.info(`[LangGraph] executeResume: Element 0 (serialized checkpoint): ${latestCheckpoint[0]}`)
                            logger.info(`[LangGraph] executeResume: Element 1 (serialized metadata): ${latestCheckpoint[1]}`)
                            logger.info(`[LangGraph] executeResume: Element 2 (parentCheckpointId): ${latestCheckpoint[2]}`)
                        } else if (latestCheckpoint?.checkpoint) {
                            logger.info(`[LangGraph] executeResume: checkpoint.checkpoint keys: ${JSON.stringify(Object.keys(latestCheckpoint.checkpoint))}`)
                            logger.info(`[LangGraph] executeResume: channel_values: ${JSON.stringify(latestCheckpoint.checkpoint.channel_values, null, 2).substring(0, 500)}`)
                            logger.info(`[LangGraph] executeResume: channel_versions: ${JSON.stringify(latestCheckpoint.checkpoint.channel_versions)}`)
                            logger.info(`[LangGraph] executeResume: versions_seen: ${JSON.stringify(latestCheckpoint.checkpoint.versions_seen)}`)
                        }
                    }
                }
            }
        }

        // Debug: Try to get the checkpoint tuple via the official API
        try {
            logger.info(`[LangGraph] executeResume: Calling getTuple with config...`)
            const tuple = await compiledGraph.checkpointer?.getTuple(config)
            logger.info(`[LangGraph] executeResume: getTuple returned: ${tuple ? 'CheckpointTuple' : 'undefined'}`)
            if (tuple) {
                logger.info(`[LangGraph] executeResume: tuple.checkpoint.id: ${tuple.checkpoint?.id}`)
                logger.info(`[LangGraph] executeResume: tuple.checkpoint.v: ${tuple.checkpoint?.v}`)
                logger.info(`[LangGraph] executeResume: tuple.checkpoint.channel_versions: ${JSON.stringify(tuple.checkpoint?.channel_versions)}`)
                logger.info(`[LangGraph] executeResume: tuple.checkpoint.versions_seen: ${JSON.stringify(tuple.checkpoint?.versions_seen)}`)
                logger.info(`[LangGraph] executeResume: tuple.checkpoint.channel_values keys: ${JSON.stringify(Object.keys(tuple.checkpoint?.channel_values || {}))}`)
                logger.info(`[LangGraph] executeResume: tuple.pendingWrites count: ${tuple.pendingWrites?.length}`)
                if (tuple.pendingWrites?.length > 0) {
                    logger.info(`[LangGraph] executeResume: tuple.pendingWrites: ${JSON.stringify(tuple.pendingWrites, null, 2).substring(0, 1000)}`)
                }
                logger.info(`[LangGraph] executeResume: tuple.metadata: ${JSON.stringify(tuple.metadata)}`)
                logger.info(`[LangGraph] executeResume: tuple.config: ${JSON.stringify(tuple.config)}`)
                logger.info(`[LangGraph] executeResume: tuple.parentConfig: ${JSON.stringify(tuple.parentConfig)}`)
            }
        } catch (e: any) {
            logger.error(`[LangGraph] executeResume: getTuple failed: ${e.message}`)
        }

        // Debug: Try getState as well
        try {
            logger.info(`[LangGraph] executeResume: Calling getState with config...`)
            const state = await compiledGraph.getState(config)
            logger.info(`[LangGraph] executeResume: getState returned: ${state ? 'StateSnapshot' : 'undefined'}`)
            if (state) {
                logger.info(`[LangGraph] executeResume: state.values: ${JSON.stringify(state.values, null, 2).substring(0, 1000)}`)
                logger.info(`[LangGraph] executeResume: state.next: ${JSON.stringify(state.next)}`)
                logger.info(`[LangGraph] executeResume: state.tasks: ${JSON.stringify(state.tasks, null, 2).substring(0, 500)}`)
                logger.info(`[LangGraph] executeResume: state.config: ${JSON.stringify(state.config)}`)
            }
        } catch (e: any) {
            logger.error(`[LangGraph] executeResume: getState failed: ${e.message}`)
        }

        const resumeCommand = new Command({ resume: humanInput })
        logger.info(`[LangGraph] executeResume: Created Command with resume`)

        // Add runtime options to config.configurable (not persisted to checkpoint)
        const configWithRuntime: RunnableConfig = {
            ...config,
            configurable: {
                ...config.configurable,
                __runtimeOptions: runtimeOptions || {}
            }
        }

        if (streaming && streamer) {
            streamer.streamStart()
            // Restore UI state for previously executed nodes (UI-only, LangGraph handles actual state)
            await streamer.restoreFromCheckpoint(compiledGraph, configWithRuntime)
            return this.executeWithStreaming(compiledGraph, resumeCommand, configWithRuntime, streamer, terminalNodeIds || new Set())
        }

        const result = await compiledGraph.invoke(resumeCommand, configWithRuntime)
        // Non-streaming doesn't detect interrupts inline, return state only
        return { state: result }
    }

    /**
     * Execute with streaming (node-by-node updates)
     *
     * Returns an object with:
     * - state: The final accumulated state
     * - interruptData: The interrupt data if an interrupt was detected (undefined otherwise)
     *
     * @param terminalNodeIds - Set of node IDs that are terminal (have no outgoing edges).
     *                          Only terminal nodes will stream their output as tokens.
     */
    private async executeWithStreaming(
        compiledGraph: any,
        input: any,
        config: RunnableConfig,
        streamer: NodeStatusStreamer,
        terminalNodeIds: Set<string>
    ): Promise<{ state: any; interruptData?: any }> {
        logger.info(`[LangGraph] executeWithStreaming: Starting...`)
        logger.info(`[LangGraph] executeWithStreaming: Input type=${typeof input}`)
        logger.info(`[LangGraph] executeWithStreaming: Input keys=${Object.keys(input || {}).join(', ')}`)
        logger.info(`[LangGraph] executeWithStreaming: Config thread_id=${config?.configurable?.thread_id}`)
        logger.info(`[LangGraph] executeWithStreaming: Terminal nodes=${Array.from(terminalNodeIds).join(', ')}`)

        let finalState: any = {
            messages: [],
            state: {},
            output: null
        }

        let interruptData: any = undefined
        let nodeCount = 0

        try {
            logger.info(`[LangGraph] executeWithStreaming: Starting stream iteration...`)
            // Use durability: "sync" to ensure checkpoints are saved synchronously
            const streamResult = await compiledGraph.stream(input, {
                ...config,
                streamMode: 'updates',
                durability: 'sync'
            })
            logger.info(`[LangGraph] executeWithStreaming: Got stream iterator`)

            for await (const chunk of streamResult) {
                logger.info(`[LangGraph] executeWithStreaming: Got chunk #${nodeCount + 1}`)
                logger.info(`[LangGraph] executeWithStreaming: Chunk keys=${Object.keys(chunk).join(', ')}`)

                // Check for __interrupt__ in the chunk (LangGraph signals interrupt this way during streaming)
                if ('__interrupt__' in chunk) {
                    logger.info(`[LangGraph] executeWithStreaming: Detected __interrupt__ in chunk`)
                    interruptData = chunk.__interrupt__
                    logger.info(`[LangGraph] executeWithStreaming: Interrupt data: ${JSON.stringify(interruptData, null, 2).substring(0, 500)}...`)
                    continue
                }

                for (const [nodeId, nodeResult] of Object.entries(chunk)) {
                    nodeCount++
                    logger.info(`[LangGraph] executeWithStreaming: Processing node ${nodeId} (${nodeCount})`)
                    logger.info(`[LangGraph] executeWithStreaming: Node result type=${typeof nodeResult}`)
                    logger.info(`[LangGraph] executeWithStreaming: Node result=${JSON.stringify(nodeResult, null, 2).substring(0, 300)}...`)

                    streamer.streamNodeStatus(nodeId, 'FINISHED', nodeResult as any)

                    // Merge state
                    const result = nodeResult as any
                    finalState = {
                        ...finalState,
                        messages: [...(finalState.messages || []), ...(result.messages || [])],
                        state: { ...finalState.state, ...(result.state || {}) },
                        output: result.output !== undefined ? result.output : finalState.output
                    }
                    logger.info(`[LangGraph] executeWithStreaming: Merged state, messages count=${finalState.messages.length}`)

                    // Stream output token for terminal nodes
                    // Only terminal nodes (nodes with no outgoing edges) stream their output to the UI
                    if (result.output && terminalNodeIds.has(nodeId)) {
                        // Extract the actual content to stream - handle both string and object formats
                        let outputContent: string | undefined
                        if (typeof result.output === 'string') {
                            outputContent = result.output
                        } else if (typeof result.output === 'object' && result.output.content) {
                            outputContent = typeof result.output.content === 'string'
                                ? result.output.content
                                : JSON.stringify(result.output.content)
                        }

                        if (outputContent) {
                            logger.info(`[LangGraph] executeWithStreaming: Streaming output token for terminal node ${nodeId}`)
                            streamer.streamCustomEvent('token', outputContent)
                        }
                    } else if (result.output) {
                        logger.info(`[LangGraph] executeWithStreaming: NOT streaming output for non-terminal node ${nodeId}`)
                    }
                }
            }
            logger.info(`[LangGraph] executeWithStreaming: Stream iteration completed, processed ${nodeCount} nodes`)
        } catch (error: any) {
            logger.error(`[LangGraph] executeWithStreaming: Error after ${nodeCount} nodes`)
            logger.error(`[LangGraph] executeWithStreaming: Error message: ${error.message}`)
            logger.error(`[LangGraph] executeWithStreaming: Error stack: ${error.stack}`)
            throw error
        }

        logger.info(`[LangGraph] executeWithStreaming: Returning final state`)
        logger.info(`[LangGraph] executeWithStreaming: Final messages count=${finalState.messages.length}`)
        const outputPreview = typeof finalState.output === 'object'
            ? JSON.stringify(finalState.output).substring(0, 100)
            : String(finalState.output ?? '').substring(0, 100)
        logger.info(`[LangGraph] executeWithStreaming: Final output=${outputPreview}...`)
        logger.info(`[LangGraph] executeWithStreaming: Has interrupt data: ${!!interruptData}`)
        return { state: finalState, interruptData }
    }

    /**
     * Get or build and compile the graph
     */
    private async getOrBuildCompiledGraph(context: NativeGraphBuildContext): Promise<any> {
        const cacheKey = context.chatflowId

        logger.info(`[LangGraph] getOrBuildCompiledGraph: cacheKey=${cacheKey}`)

        if (hasGraphCached(cacheKey)) {
            logger.info(`[LangGraph] getOrBuildCompiledGraph: Using cached graph`)
            return getCachedGraph(cacheKey)!
        }

        logger.info(`[LangGraph] getOrBuildCompiledGraph: Building new graph...`)

        try {
            const graph = await this.graphBuilder.buildGraph(context)
            logger.info(`[LangGraph] getOrBuildCompiledGraph: Graph built, getting checkpointer...`)

            const checkpointer = await getCheckpointer(cacheKey)
            logger.info(`[LangGraph] getOrBuildCompiledGraph: Checkpointer obtained, compiling graph...`)

            const compiledGraph = graph.compile({ checkpointer })
            logger.info(`[LangGraph] getOrBuildCompiledGraph: Graph compiled successfully`)

            cacheGraph(cacheKey, compiledGraph)
            logger.info(`[LangGraph] getOrBuildCompiledGraph: Graph cached`)

            return compiledGraph
        } catch (error: any) {
            logger.error(`[LangGraph] getOrBuildCompiledGraph: Error building/compiling graph`)
            logger.error(`[LangGraph] Error message: ${error.message}`)
            logger.error(`[LangGraph] Error stack: ${error.stack}`)
            throw error
        }
    }

    /**
     * Clear the compiled graph cache
     */
    clearCache(chatflowId?: string, includeCheckpointer: boolean = false): void {
        clearGraphCache(chatflowId, includeCheckpointer)
    }
}
