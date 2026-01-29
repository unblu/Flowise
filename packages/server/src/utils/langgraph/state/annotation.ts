import { Annotation } from '@langchain/langgraph'
import { BaseMessage } from '@langchain/core/messages'
import { IReactFlowObject } from '../../../Interface'
import { ExecuteNativeFlowOptions } from '../execution/types'

/**
 * Node types that use conditional routing (only one output path is taken based on conditions)
 */
export const CONDITIONAL_NODE_TYPES = ['ConditionAgent', 'HumanInput', 'Condition', 'Loop']

/**
 * Node types that trigger an interrupt for human-in-the-loop
 */
export const INTERRUPT_NODE_TYPES = ['humanInputAgentflow']

/**
 * State definition using LangGraph's native Annotation API
 *
 * In LangGraph, we define channels for different parts of state:
 * - messages: conversation history (appended)
 * - state: custom workflow state (merged)
 * - output: final output from finish node (replaced)
 * - __userInput: the original user question (preserved throughout execution)
 * - __humanInput: human input response for resuming interrupted nodes
 *
 * IMPORTANT: Runtime options (sseStreamer, appDataSource, etc.) are NOT stored in state
 * because they contain non-serializable objects. Instead, they are passed via
 * config.configurable.__runtimeOptions which is not persisted to checkpoints.
 */
export const AgentState = Annotation.Root({
    messages: Annotation<BaseMessage[]>({
        reducer: (current, update) => current.concat(update),
        default: () => []
    }),
    state: Annotation<Record<string, any>>({
        reducer: (current, update) => ({ ...current, ...update }),
        default: () => ({})
    }),
    output: Annotation<any>({
        reducer: (_, update) => update, // Replace strategy: always use new value
        default: () => null
    }),
    __userInput: Annotation<string>({
        reducer: (current, update) => update || current, // Keep original if no update
        default: () => ''
    }),
    __humanInput: Annotation<any>({
        reducer: (_, update) => update, // Replace strategy: use latest human input
        default: () => null
    }),
    __loopCounters: Annotation<Record<string, number>>({
        reducer: (current, update) => ({ ...current, ...update }), // Merge loop counters
        default: () => ({})
    }),
    /**
     * Form data from form input nodes
     * This enables variable resolution like {{ $form.fieldName }}
     */
    __formData: Annotation<Record<string, any>>({
        reducer: (current, update) => ({ ...current, ...update }), // Merge form data
        default: () => ({})
    }),
    /**
     * Iteration context for loop nodes
     * This enables variable resolution like {{ $iteration }} and {{ $iteration.fieldName }}
     */
    __iterationContext: Annotation<{ value: any; index: number } | null>({
        reducer: (_, update) => update, // Replace with latest iteration context
        default: () => null
    }),
    /**
     * Stores outputs from all executed nodes, keyed by nodeId
     * This enables variable resolution like {{ nodeId }} or {{ nodeId.output.path }}
     */
    __nodeOutputs: Annotation<Record<string, any>>({
        reducer: (current, update) => ({ ...current, ...update }), // Merge node outputs
        default: () => ({})
    }),
    /**
     * UI display fields - these are passed through for the Execution page
     * They are replaced (not merged) because they represent the current node's data
     */
    input: Annotation<any>({
        reducer: (_, update) => update, // Replace with latest
        default: () => ({})
    }),
    chatHistory: Annotation<any[]>({
        reducer: (_, update) => update, // Replace with latest
        default: () => []
    })
})

export type AgentStateType = typeof AgentState.State

/**
 * Graph build context - contains all dependencies needed to build a LangGraph
 */
export interface NativeGraphBuildContext {
    flowData: IReactFlowObject
    chatflowId: string
    /** Human-readable name of the chatflow (for observability/logging) */
    chatflowName?: string
    appDataSource: any
    databaseEntities: any
    componentNodes: any
    cachePool?: any
    overrideConfig?: Record<string, any>
    /**
     * Stack of parent flow IDs to detect circular dependencies
     * e.g., [flowA, flowB] means we're building flowB as a subgraph of flowA
     */
    parentFlowStack?: string[]
    /**
     * Runtime options that need to be passed to nodes during execution
     * These are set by the executor before running the graph
     */
    runtimeOptions?: ExecuteNativeFlowOptions
}
