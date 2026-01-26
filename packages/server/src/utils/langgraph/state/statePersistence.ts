/**
 * State Persistence Utilities for LangGraph Executor
 *
 * This module provides utilities for:
 * - Extracting configuration from the Start node
 * - Parsing overrideConfig.startState from API requests
 * - Loading previous state from LangGraph checkpoints
 * - Building initial state by merging previous state with overrides
 */

import { IReactFlowNode, IReactFlowObject } from '../../../Interface'
import logger from '../../logger'

/**
 * Configuration extracted from the Start node
 */
export interface StartNodeConfig {
    startPersistState: boolean
}

/**
 * Options for resolving the thread ID
 */
export interface ThreadIdOptions {
    chatId: string
    executionId: string
    humanInput?: any
    providedThreadId?: string
    sessionId?: string
    startPersistState?: boolean
}

/**
 * Names of valid start nodes in agentflows
 */
const START_NODE_NAMES = ['startAgentflow', 'unbluBotStartAgentflow']

/**
 * Extract configuration from the Start node
 *
 * @param flowData - The flow data containing nodes and edges
 * @returns StartNodeConfig with extracted settings
 */
export function getStartNodeConfig(flowData: IReactFlowObject): StartNodeConfig {
    const startNode = flowData.nodes.find((node: IReactFlowNode) =>
        START_NODE_NAMES.includes(node.data.name)
    )

    return {
        startPersistState: startNode?.data.inputs?.startPersistState === true
    }
}

/**
 * Parse overrideConfig.startState into a flat object
 *
 * Supports both formats:
 * - Array format: [{"key": "x", "value": "y"}, ...]
 * - Object format: {"x": "y", ...}
 *
 * IMPORTANT: Null and undefined values are filtered out to prevent
 * LangChain/LangGraph serialization issues. If you need to "clear" a value,
 * use an empty string instead of null.
 *
 * @param overrideConfig - The override configuration from the API request
 * @returns Parsed state object (with null/undefined values filtered out)
 */
export function parseStartStateOverride(overrideConfig?: Record<string, any>): Record<string, any> {
    if (!overrideConfig?.startState) {
        return {}
    }

    const startState = overrideConfig.startState

    // Normalize to object format
    // Array Format: [{"key": "foo", "value": "bar"}] -> {"foo": "bar"}
    // Object Format: {"foo": "bar"} -> {"foo": "bar"}
    const entries: [string, any][] = Array.isArray(startState)
        ? startState.filter((item) => item.key).map((item) => [item.key, item.value])
        : typeof startState === 'object' && startState !== null
          ? Object.entries(startState)
          : []

    // Filter out null and undefined values to prevent LangGraph serialization issues
    return Object.fromEntries(entries.filter(([, value]) => value !== undefined && value !== null))
}

/**
 * Load previous state from checkpoint if available
 *
 * Uses LangGraph's getState() to retrieve the checkpoint state.
 * Returns empty object if no checkpoint exists or on error.
 *
 * @param compiledGraph - The compiled LangGraph
 * @param config - The runnable config with thread_id
 * @returns Previous state from checkpoint, or empty object
 */
export async function loadPreviousStateFromCheckpoint(
    compiledGraph: any,
    config: any
): Promise<Record<string, any>> {
    try {
        const checkpointState = await compiledGraph.getState(config)
        if (checkpointState?.values?.state) {
            logger.debug(`[LangGraph] Loaded previous state from checkpoint`)
            return checkpointState.values.state
        }
    } catch (error) {
        // No previous checkpoint - ok, start fresh
        logger.debug(`[LangGraph] No previous checkpoint found, starting fresh`)
    }
    return {}
}

/**
 * Build the initial state by merging previous state with overrides
 *
 * Merge order: previousState → overrideState (override wins on conflicts)
 *
 * @param previousState - State loaded from checkpoint
 * @param overrideConfig - Override configuration from API request
 * @returns Merged initial state
 */
export function buildInitialState(
    previousState: Record<string, any>,
    overrideConfig?: Record<string, any>
): Record<string, any> {
    const overrideState = parseStartStateOverride(overrideConfig)
    return { ...previousState, ...overrideState }
}
