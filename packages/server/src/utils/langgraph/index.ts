/**
 * LangGraph-based AgentFlow Execution Engine
 *
 * This module provides an alternative implementation of agentflow execution
 * using LangGraph instead of the custom queue-based execution in buildAgentflow.ts.
 *
 * Key advantages:
 * - Native subgraph support (replaces HTTP calls)
 * - Built-in checkpointing and state management
 * - Better human-in-the-loop with interrupts
 * - Cleaner loop and iteration handling
 * - Production-ready graph execution framework
 */

// =============================================================================
// State & Types
// =============================================================================
export {
    AgentState,
    AgentStateType,
    NativeGraphBuildContext,
    CONDITIONAL_NODE_TYPES,
    INTERRUPT_NODE_TYPES
} from './state/annotation'

// =============================================================================
// State Persistence
// =============================================================================
export {
    getStartNodeConfig,
    parseStartStateOverride,
    loadPreviousStateFromCheckpoint,
    buildInitialState,
    type StartNodeConfig,
    type ThreadIdOptions
} from './state/statePersistence'

// =============================================================================
// Graph Building
// =============================================================================
export { NativeLangGraphBuilder } from './graph/nativeBuilder'

// =============================================================================
// Graph Execution
// =============================================================================
export { NativeLangGraphExecutor } from './graph/nativeExecutor'
export type { ExecuteNativeFlowOptions, NativeFlowExecutionResult, NodeMetadataMap, HumanInputAction } from './execution/types'

// =============================================================================
// Execution Utilities
// =============================================================================
export {
    getCachedThreadId,
    cacheThreadId,
    removeCachedThreadId,
    getCachedGraph,
    cacheGraph,
    hasGraphCached,
    clearGraphCache,
    clearGraphCacheWithDependents,
    registerSubflowDependencies,
    getParentFlowIds,
    removeParentFromDependencies,
    resolveThreadId
} from './execution/graphCache'
export { checkForInterrupt, handleInterrupt, handleSuccess, buildHumanInputAction } from './execution/interruptHandler'

// =============================================================================
// Streaming Utilities
// =============================================================================
export { NodeStatusStreamer, buildNodeMetadataMap } from './streaming/nodeStatusStreamer'

// =============================================================================
// Graph Building Utilities
// =============================================================================
export { createNodeFunction, buildNodeInput } from './nodes/nodeFactory'
export { createRoutingFunction, createLoopRoutingFunction, buildPathMap } from './routing/conditionalRouting'
export { buildSubgraphForExecuteFlow, setGraphBuilder } from './subgraph/subgraphBuilder'

// =============================================================================
// Utilities
// =============================================================================
export { FlowDataFilter, UI_ONLY_NODE_NAMES, type FlowDataFilterConfig, type FilterResult } from './FlowDataFilter'

// =============================================================================
// Legacy (deprecated - kept for backwards compatibility)
// =============================================================================
export { agentFlowStateChannels, type AgentFlowState, type ExecutionNode } from './state/schema'
export { AgentFlowGraphBuilder, createGraphBuilder, type GraphBuildContext } from './graph/builder'
export {
    AgentFlowExecutor,
    getExecutor,
    executeAgentFlowLangGraph,
    type ExecuteAgentFlowOptions,
    type AgentFlowExecutionResult
} from './graph/executor'
export { chatHistoryReducer, deepMergeState, incrementLoopCounter, resetLoopCounter, getLoopCount } from './state/reducers'
