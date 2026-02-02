export interface ILLMMessage {
    role: 'system' | 'assistant' | 'user' | 'tool' | 'developer'
    content: string
}

export interface IStructuredOutput {
    key: string
    type: 'string' | 'stringArray' | 'number' | 'boolean' | 'enum' | 'jsonArray'
    enumValues?: string
    description?: string
    jsonSchema?: string
}

export interface IFlowState {
    key: string
    value: string
}

// =============================================================================
// Node Execution Metadata Types
// =============================================================================
// These types provide a standardized way for nodes to report execution metadata
// for observability and debugging purposes.

/**
 * Timing metadata for node execution.
 * All timestamps are in milliseconds (Unix epoch or Date.now()).
 */
export interface INodeTimingMetadata {
    /** Start time in milliseconds (Date.now() at execution start) */
    start: number
    /** End time in milliseconds (Date.now() at execution end) */
    end: number
    /** Duration in milliseconds (end - start) */
    delta: number
}

/**
 * Token usage metadata for LLM operations.
 * Uses snake_case to match LangChain conventions.
 */
export interface INodeTokenUsage {
    /** Number of tokens in the input/prompt */
    input_tokens: number
    /** Number of tokens in the output/completion */
    output_tokens: number
    /** Total tokens (input + output) */
    total_tokens: number
    /** Additional token breakdown (e.g., tool_call_tokens) */
    [key: string]: number
}

/**
 * HTTP request/response metadata for HTTP nodes.
 */
export interface INodeHttpMetadata {
    method?: string
    url?: string
    statusCode?: number
    statusText?: string
    responseTimeMs?: number
    headers?: Record<string, string>
}

/**
 * Tool execution metadata.
 */
export interface INodeToolMetadata {
    /** Name of the tool */
    name: string
    /** Input arguments passed to the tool */
    input?: any
    /** Output from the tool */
    output?: any
    /** Whether the tool execution succeeded */
    success: boolean
    /** Error message if failed */
    error?: string
    /** Execution duration in ms */
    durationMs?: number
}

/**
 * Standard node execution metadata.
 * Nodes should include this in their output for consistent observability.
 *
 * @example
 * ```typescript
 * const tracker = createNodeMetadataTracker()
 *
 * // ... execute node logic ...
 *
 * return {
 *     messages: [...],
 *     state: newState,
 *     output: { content: result },
 *     __nodeMetadata: tracker.finish()  // NOT inside output - adds timeMetadata automatically
 * }
 * ```
 */
export interface INodeExecutionMetadata {
    /** Timing information (always recommended) */
    timeMetadata?: INodeTimingMetadata
    /** Token usage for LLM operations */
    usageMetadata?: INodeTokenUsage
    /** Model name/identifier for LLM nodes */
    model?: string
    /** Tools that were called during execution */
    calledTools?: INodeToolMetadata[]
    /** HTTP metadata for HTTP nodes */
    httpMetadata?: INodeHttpMetadata
    /** Loop/iteration metadata */
    loopMetadata?: {
        iteration: number
        total?: number
        itemIndex?: number
    }
    /** Custom metadata specific to the node type */
    custom?: Record<string, any>
}
