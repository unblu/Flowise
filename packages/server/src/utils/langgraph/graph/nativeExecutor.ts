import { Command } from '@langchain/langgraph'
import { RunnableConfig } from '@langchain/core/runnables'
import { v4 as uuidv4 } from 'uuid'
import logger from '../../../utils/logger'
import { lgLog, lgTimer } from '../logging'
import { LogContext } from '../logging/types'

// Import from modular files
import { NativeLangGraphBuilder } from './nativeBuilder'
import { NativeGraphBuildContext, AgentStateType } from '../state/annotation'
import { ExecuteNativeFlowOptions, NativeFlowExecutionResult } from '../execution/types'
import {
    getCachedGraph,
    cacheGraph,
    hasGraphCached,
    clearGraphCache,
    getCachedSubgraphMetadata,
    cacheSubgraphMetadata,
    resolveThreadId
} from '../execution/graphCache'
import { SubgraphMetadata } from '../execution/types'
import { NodeStatusStreamer, buildNodeMetadataMap } from '../streaming/nodeStatusStreamer'
import { checkForInterrupt, handleInterrupt, handleSuccess } from '../execution/interruptHandler'
import { getCheckpointer } from '../checkpointer'
import {
    getStartNodeConfig,
    loadPreviousStateFromCheckpoint,
    buildInitialState,
    StartNodeConfig
} from '../state/statePersistence'
import { isObservabilityEnabled, startTrace, completeTrace, createNodeTracer, NodeTracer } from '../observability'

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
        const { chatflowId, overrideConfig } = context

        const executionId = uuidv4()
        const actualChatId = chatId || uuidv4()
        // Use chatId as sessionId fallback to ensure chat history is found on subsequent executions
        const actualSessionId = sessionId || actualChatId

        // Extract start node configuration (startPersistState flag)
        const startConfig = getStartNodeConfig(context.flowData)

        // Determine threadId based on execution context
        // - For resume: use cached threadId
        // - For persistent state: use sessionId as stable threadId
        // - Otherwise: unique threadId per execution
        const actualThreadId = resolveThreadId({
            chatId: actualChatId,
            executionId,
            humanInput,
            providedThreadId: options.threadId,
            sessionId: actualSessionId,
            startPersistState: startConfig.startPersistState
        })

        // Create log context for correlation
        const logCtx: LogContext = { threadId: actualThreadId, chatflowId }

        // Start observability trace if enabled
        if (isObservabilityEnabled()) {
            startTrace(
                executionId,
                actualChatId,
                actualSessionId,
                actualThreadId,
                chatflowId,
                !!humanInput,  // isResume
                question,
                context.chatflowName,
                overrideConfig?.startState
            )
        }

        // Log flow start
        lgLog.exec.flowStart(question || '', !!humanInput, !!streaming, logCtx)

        const flowTimer = lgTimer.start('flow')

        try {
            // Get or build and compile the graph (includes subgraph metadata)
            const graphTimer = lgTimer.start('graph_compile')
            const { compiledGraph, subgraphMetadata } = await this.getOrBuildCompiledGraph(context)
            lgLog.perf.graphCompilation(chatflowId, graphTimer.stop(), hasGraphCached(chatflowId), logCtx)

            // Build node metadata map for UI streaming
            const nodeMetadataMap = buildNodeMetadataMap(context.flowData.nodes, context.flowData.edges)

            // Prepare config
            const config: RunnableConfig = {
                configurable: { thread_id: actualThreadId }
            }

            // ALWAYS create streamer to collect executedData (even without SSE)
            // The streamer will only stream to SSE if sseStreamer is provided
            const streamer = new NodeStatusStreamer(sseStreamer, actualChatId, nodeMetadataMap, subgraphMetadata)

            // Create tracer for observability (separate from UI streaming)
            const tracer = createNodeTracer(executionId, nodeMetadataMap, subgraphMetadata)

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

            // Compute terminal node IDs from flow data (nodes with no outgoing edges)
            const terminalNodeIds = this.computeTerminalNodeIds(context.flowData.nodes, context.flowData.edges)

            // Execute the graph
            const executionResult = humanInput
                ? await this.executeResume(compiledGraph, config, humanInput, streaming, streamer, tracer, runtimeOptions, terminalNodeIds, logCtx)
                : await this.executeInitial(
                      compiledGraph,
                      config,
                      question,
                      streaming,
                      streamer,
                      tracer,
                      runtimeOptions,
                      terminalNodeIds,
                      logCtx,
                      overrideConfig,
                      startConfig
                  )

            const { state: finalState, interruptData, nodeTimings } = executionResult

            // Log final state
            lgLog.state.final(finalState, logCtx)

            // Check for interrupt and handle result
            let isInterrupted = false
            let interruptPayload: any = undefined

            // For streaming mode, we detect interrupts inline via __interrupt__ in the stream
            if (streaming && interruptData) {
                isInterrupted = true
                if (Array.isArray(interruptData) && interruptData.length > 0) {
                    interruptPayload = interruptData[0].value
                } else {
                    interruptPayload = interruptData
                }
            } else if (!streaming) {
                // For non-streaming mode, we need to use getState() to check for interrupts
                // Use subgraphs: true to also check for interrupts in subgraphs
                try {
                    const graphState = await compiledGraph.getState(config, { subgraphs: true })
                    const interruptCheck = checkForInterrupt(graphState)
                    isInterrupted = interruptCheck.isInterrupted
                    interruptPayload = interruptCheck.interruptPayload
                } catch (getStateError: any) {
                    logger.warn(`[LangGraph] Could not get state for interrupt check: ${getStateError.message}`)
                }
            }

            // Log flow completion
            const flowDuration = flowTimer.stop()
            lgLog.exec.flowComplete(flowDuration, nodeTimings?.length || 0, true, finalState?.output, logCtx)
            if (nodeTimings && nodeTimings.length > 0) {
                lgLog.perf.flowSummary(flowDuration, nodeTimings, logCtx)
            }

            if (isInterrupted) {
                // Complete observability trace with INTERRUPTED status
                if (isObservabilityEnabled()) {
                    completeTrace(executionId, 'INTERRUPTED', finalState?.output, finalState?.state)
                }
                return handleInterrupt(interruptPayload, finalState, executionId, actualSessionId, actualChatId, actualThreadId, streamer)
            }

            // Complete observability trace with FINISHED status
            if (isObservabilityEnabled()) {
                completeTrace(executionId, 'FINISHED', finalState?.output, finalState?.state)
            }
            return handleSuccess(finalState, executionId, actualSessionId, actualChatId, actualThreadId, streamer)
        } catch (error: any) {
            logger.error(`[LangGraph] Execution failed: ${error.message}`)

            // Complete observability trace with ERROR status
            if (isObservabilityEnabled()) {
                completeTrace(executionId, 'ERROR', undefined, undefined)
            }

            if (sseStreamer) {
                sseStreamer.streamAgentFlowEvent(actualChatId, 'ERROR')
            }

            throw new Error(`LangGraph execution failed: ${error.message}`)
        }
    }

    /**
     * Compute terminal node IDs from flow data
     * Terminal nodes are nodes that have no outgoing edges
     */
    private computeTerminalNodeIds(nodes: any[], edges: any[]): Set<string> {
        const nodeIdsWithOutgoingEdges = new Set(edges.map((edge: any) => edge.source))
        const terminalNodes = nodes.filter((node: any) => !nodeIdsWithOutgoingEdges.has(node.id))
        return new Set(terminalNodes.map((node: any) => node.id))
    }

    /**
     * Execute initial graph invocation
     *
     * Returns an object with:
     * - state: The final state
     * - interruptData: Interrupt data if detected during streaming (undefined otherwise)
     * - nodeTimings: Array of node timing data for performance logging
     */
    private async executeInitial(
        compiledGraph: any,
        config: RunnableConfig,
        question: string,
        streaming: boolean | undefined,
        streamer?: NodeStatusStreamer,
        tracer?: NodeTracer,
        runtimeOptions?: Record<string, any>,
        terminalNodeIds?: Set<string>,
        logCtx?: LogContext,
        overrideConfig?: Record<string, any>,
        startConfig?: StartNodeConfig
    ): Promise<{ state: any; interruptData?: any; nodeTimings?: Array<{ nodeId: string; nodeType: string; durationMs: number }> }> {
        // Load previous state from checkpoint if startPersistState is enabled
        let previousState: Record<string, any> = {}
        if (startConfig?.startPersistState) {
            previousState = await loadPreviousStateFromCheckpoint(compiledGraph, config)
            if (Object.keys(previousState).length > 0) {
                logger.debug(`[LangGraph] Loaded previous state: ${JSON.stringify(previousState)}`)
            }
        }

        // Build initial state by merging previous state with overrideConfig.startState
        // Merge order: previousState → overrideConfig.startState (override wins on conflicts)
        const mergedState = buildInitialState(previousState, overrideConfig)
        if (Object.keys(mergedState).length > 0) {
            logger.debug(`[LangGraph] Merged initial state: ${JSON.stringify(mergedState)}`)
        }

        // IMPORTANT: Do NOT include __runtimeOptions in state - it contains non-serializable objects
        const initialState: Partial<AgentStateType> = {
            messages: [],
            state: mergedState,
            __userInput: question
        } as any

        // Log initial state
        lgLog.state.initial(question, initialState, logCtx)

        // Add runtime options to config.configurable (not persisted to checkpoint)
        const configWithRuntime: RunnableConfig = {
            ...config,
            configurable: {
                ...config.configurable,
                __runtimeOptions: runtimeOptions || {}
            }
        }

        // Always use streaming internally to collect executedData for all nodes (including subgraphs)
        // The streamer will only emit SSE events if sseStreamer is provided
        if (streamer) {
            if (streaming) {
                streamer.streamStart()
            }
            return this.executeWithStreaming(compiledGraph, initialState, configWithRuntime, streamer, tracer, terminalNodeIds || new Set(), logCtx)
        }

        // Fallback if no streamer (shouldn't happen in practice)
        const result = await compiledGraph.invoke(initialState, configWithRuntime)
        return { state: result }
    }

    /**
     * Execute resume from interrupt
     *
     * Returns an object with:
     * - state: The final state
     * - interruptData: Interrupt data if detected during streaming (undefined otherwise)
     * - nodeTimings: Array of node timing data for performance logging
     */
    private async executeResume(
        compiledGraph: any,
        config: RunnableConfig,
        humanInput: any,
        streaming: boolean | undefined,
        streamer?: NodeStatusStreamer,
        tracer?: NodeTracer,
        runtimeOptions?: Record<string, any>,
        terminalNodeIds?: Set<string>,
        logCtx?: LogContext
    ): Promise<{ state: any; interruptData?: any; nodeTimings?: Array<{ nodeId: string; nodeType: string; durationMs: number }> }> {
        // Log resume
        const humanInputType = humanInput?.type === 'reject' ? 'reject' : 'proceed'
        lgLog.interrupt.resumed('unknown', humanInputType, humanInput?.feedback, logCtx)

        // Log checkpoint restore
        const checkpointTimer = lgTimer.start('checkpoint_restore')
        try {
            const tuple = await compiledGraph.checkpointer?.getTuple(config)
            lgLog.interrupt.checkpointRestore(
                tuple?.checkpoint?.id,
                !!tuple?.checkpoint?.channel_values,
                (tuple?.pendingWrites?.length || 0) > 0,
                logCtx
            )
        } catch (e: any) {
            // Checkpoint restore failed, log but continue
        }
        lgLog.perf.checkpointTiming('restore', checkpointTimer.stop(), logCtx)

        const resumeCommand = new Command({ resume: humanInput })

        // Add runtime options to config.configurable (not persisted to checkpoint)
        const configWithRuntime: RunnableConfig = {
            ...config,
            configurable: {
                ...config.configurable,
                __runtimeOptions: runtimeOptions || {}
            }
        }

        // Always use streaming internally to collect executedData for all nodes (including subgraphs)
        // The streamer will only emit SSE events if sseStreamer is provided
        if (streamer) {
            if (streaming) {
                streamer.streamStart()
            }
            await streamer.restoreFromCheckpoint(compiledGraph, configWithRuntime)
            return this.executeWithStreaming(compiledGraph, resumeCommand, configWithRuntime, streamer, tracer, terminalNodeIds || new Set(), logCtx)
        }

        // Fallback if no streamer (shouldn't happen in practice)
        const result = await compiledGraph.invoke(resumeCommand, configWithRuntime)
        return { state: result }
    }

    /**
     * Execute with streaming (node-by-node updates)
     *
     * Returns an object with:
     * - state: The final accumulated state
     * - interruptData: The interrupt data if an interrupt was detected (undefined otherwise)
     * - nodeTimings: Array of node timing data for performance logging
     *
     * @param terminalNodeIds - Set of node IDs that are terminal (have no outgoing edges).
     *                          Only terminal nodes will stream their output as tokens.
     */
    private async executeWithStreaming(
        compiledGraph: any,
        input: any,
        config: RunnableConfig,
        streamer: NodeStatusStreamer,
        tracer: NodeTracer | undefined,
        terminalNodeIds: Set<string>,
        logCtx?: LogContext
    ): Promise<{ state: any; interruptData?: any; nodeTimings?: Array<{ nodeId: string; nodeType: string; durationMs: number }> }> {
        let finalState: any = {
            messages: [],
            state: {},
            output: null
        }

        let interruptData: any = undefined
        let nodeCount = 0
        const nodeTimings: Array<{ nodeId: string; nodeType: string; durationMs: number }> = []

        try {
            // Use durability: "sync" to ensure checkpoints are saved synchronously
            // Use subgraphs: true to also stream node updates from subgraphs (ExecuteFlow nodes)
            const streamResult = await compiledGraph.stream(input, {
                ...config,
                streamMode: 'updates',
                durability: 'sync',
                subgraphs: true
            })

            let currentNodeTimer: ReturnType<typeof lgTimer.start> | undefined
            let chunkCount = 0

            for await (const streamEvent of streamResult) {
                chunkCount++

                // With subgraphs: true, the stream yields tuples [namespace, chunk]
                // - namespace is an array like [] for parent nodes or ['executeFlow_0'] for subgraph nodes
                // - chunk is the actual node update { nodeId: result }
                let namespace: string[] = []
                let chunk: Record<string, any>

                if (Array.isArray(streamEvent)) {
                    // Subgraph format: [namespace, chunk]
                    namespace = streamEvent[0] as string[]
                    chunk = streamEvent[1] as Record<string, any>
                } else {
                    // Fallback for non-subgraph format (shouldn't happen with subgraphs: true)
                    chunk = streamEvent as Record<string, any>
                }

                const isSubgraphEvent = namespace.length > 0
                logger.debug(`[LangGraph] Stream chunk ${chunkCount}: namespace=${JSON.stringify(namespace)}, keys=${JSON.stringify(Object.keys(chunk))}`)

                // Check for __interrupt__ in the chunk
                if ('__interrupt__' in chunk) {
                    interruptData = chunk.__interrupt__
                    logger.debug(`[LangGraph] Interrupt detected in chunk`)
                    continue
                }

                for (const [nodeId, nodeResult] of Object.entries(chunk)) {
                    // Stop previous node timer and start new one
                    if (currentNodeTimer && nodeTimings.length > 0) {
                        const prevTiming = nodeTimings[nodeTimings.length - 1]
                        prevTiming.durationMs = currentNodeTimer.stop()
                    }
                    currentNodeTimer = lgTimer.start(nodeId)

                    nodeCount++
                    const result = nodeResult as any
                    const nodeType = result.__nodeType || 'unknown'
                    const nodeName = result.__nodeName || nodeId
                    const subgraphNamespace = isSubgraphEvent ? namespace : undefined

                    // Log node start
                    lgLog.exec.nodeStart(
                        nodeId,
                        nodeType,
                        nodeName,
                        { ...result, __subgraphNamespace: subgraphNamespace },
                        nodeCount,
                        undefined,
                        logCtx
                    )

                    // Add timing entry (duration will be updated when next node starts or stream ends)
                    nodeTimings.push({ nodeId, nodeType, durationMs: 0 })

                    // Capture stateBefore for observability (the workflow state BEFORE this node's result is merged)
                    // For subgraph nodes, we capture the parent graph's state for context
                    // Note: Subgraph internal state is managed by LangGraph and merged automatically
                    const stateBefore = { ...finalState.state }

                    // Stream node status to UI (separate from tracing)
                    streamer.streamNodeStatus(nodeId, 'FINISHED', result, undefined, subgraphNamespace)

                    // Trace node execution for observability (separate from UI streaming)
                    tracer?.traceNodeExecution(nodeId, 'FINISHED', result, nodeName, stateBefore)

                    // Merge state - only merge from non-subgraph nodes to avoid duplicates
                    // Subgraph state is already merged into the parent's state by LangGraph
                    if (!isSubgraphEvent) {
                        finalState = {
                            ...finalState,
                            messages: [...(finalState.messages || []), ...(result.messages || [])],
                            state: { ...finalState.state, ...(result.state || {}) },
                            output: result.output !== undefined ? result.output : finalState.output
                        }
                        lgLog.state.change(nodeId, finalState, result, logCtx)
                    }

                    // Stream output token for terminal nodes (parent graph only)
                    if (!isSubgraphEvent && result.output && terminalNodeIds.has(nodeId)) {
                        const outputContent = extractOutputContent(result.output)
                        if (outputContent) {
                            streamer.streamCustomEvent('token', outputContent)
                        }
                    }

                    // Log node complete
                    lgLog.exec.nodeComplete(nodeId, nodeType, nodeName, 0, result, logCtx)
                }
            }

            // Stop final node timer
            if (currentNodeTimer && nodeTimings.length > 0) {
                const finalTiming = nodeTimings[nodeTimings.length - 1]
                finalTiming.durationMs = currentNodeTimer.stop()
            }

            // Log stream completion
            logger.debug(`[LangGraph] Stream completed: ${chunkCount} chunks, ${nodeCount} nodes, finalState.output=${JSON.stringify(finalState.output)?.substring(0, 100)}`)

            // Log performance for slow nodes
            for (const timing of nodeTimings) {
                lgLog.perf.nodeTiming(timing.nodeId, timing.nodeType, timing.durationMs, logCtx)
                if (timing.durationMs > 5000) {
                    lgLog.perf.slowNodeWarning(timing.nodeId, timing.nodeType, timing.durationMs, 5000, logCtx)
                }
            }
        } catch (error: any) {
            logger.error(`[LangGraph] Streaming error: ${error.message}`)
            throw error
        }

        return { state: finalState, interruptData, nodeTimings }
    }

    /**
     * Get or build and compile the graph
     *
     * @returns Object with compiledGraph and subgraphMetadata
     */
    private async getOrBuildCompiledGraph(
        context: NativeGraphBuildContext
    ): Promise<{ compiledGraph: any; subgraphMetadata: SubgraphMetadata[] }> {
        const cacheKey = context.chatflowId

        // TODO: Cache disabled until dependency tracking works reliably for subflows
        // When re-enabling, ensure subflow changes invalidate parent caches correctly
        // if (hasGraphCached(cacheKey)) {
        //     return {
        //         compiledGraph: getCachedGraph(cacheKey)!,
        //         subgraphMetadata: getCachedSubgraphMetadata(cacheKey) || []
        //     }
        // }

        try {
            const buildResult = await this.graphBuilder.buildGraph(context)
            const checkpointer = await getCheckpointer(cacheKey)
            const compiledGraph = buildResult.compiledGraph.compile({ checkpointer })

            // Keep caching for dependency tracking (even if we don't use cached graphs)
            cacheGraph(cacheKey, compiledGraph)
            cacheSubgraphMetadata(cacheKey, buildResult.subgraphMetadata)

            return {
                compiledGraph,
                subgraphMetadata: buildResult.subgraphMetadata
            }
        } catch (error: any) {
            logger.error(`[LangGraph] Error building/compiling graph: ${error.message}`)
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

/**
 * Extract output content as a string from various output formats
 */
function extractOutputContent(output: any): string | undefined {
    if (typeof output === 'string') {
        return output
    }
    if (typeof output === 'object' && output.content) {
        return typeof output.content === 'string' ? output.content : JSON.stringify(output.content)
    }
    return undefined
}
