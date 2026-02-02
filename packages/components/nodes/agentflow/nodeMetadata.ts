/**
 * Node Metadata Utilities
 *
 * Provides helper functions for agentflow nodes to easily capture and report
 * execution metadata for observability purposes.
 *
 * IMPORTANT: Use __nodeMetadata at the TOP LEVEL of the return object,
 * NOT inside output. This ensures metadata is captured for observability
 * but NOT included in the API response.
 *
 * @example Basic usage with timing:
 * ```typescript
 * import { createNodeMetadataTracker } from './nodeMetadata'
 *
 * async run(nodeData, input, options) {
 *     const tracker = createNodeMetadataTracker()
 *
 *     // ... execute node logic ...
 *
 *     return {
 *         messages: [...],
 *         state: newState,
 *         output: { content: result },
 *         __nodeMetadata: tracker.finish()  // Adds timeMetadata (NOT in API output)
 *     }
 * }
 * ```
 *
 * @example With LLM token tracking:
 * ```typescript
 * const tracker = createNodeMetadataTracker()
 *
 * const response = await llm.invoke(messages)
 *
 * if (response.usage_metadata) {
 *     tracker.addTokenUsage(response.usage_metadata)
 * }
 *
 * return {
 *     output: { content: response.content },
 *     __nodeMetadata: tracker.finish()  // Includes timeMetadata and usageMetadata
 * }
 * ```
 */

import {
    INodeTimingMetadata,
    INodeTokenUsage,
    INodeToolMetadata,
    INodeHttpMetadata,
    INodeExecutionMetadata
} from './Interface.Agentflow'

// =============================================================================
// Metadata Tracker Class
// =============================================================================

/**
 * Tracker for collecting node execution metadata.
 * Create one at the start of node execution, add data as you go,
 * then call finish() to get the final metadata object.
 */
export class NodeMetadataTracker {
    private startTime: number
    private endTime?: number
    private tokenUsage?: INodeTokenUsage
    private model?: string
    private calledTools: INodeToolMetadata[] = []
    private httpMetadata?: INodeHttpMetadata
    private loopMetadata?: { iteration: number; total?: number; itemIndex?: number }
    private custom: Record<string, any> = {}

    constructor() {
        this.startTime = Date.now()
    }

    /**
     * Add token usage from an LLM response.
     * Accepts LangChain's usage_metadata format or custom format.
     */
    addTokenUsage(usage: Partial<INodeTokenUsage> | Record<string, any>): this {
        this.tokenUsage = {
            input_tokens: usage.input_tokens ?? usage.inputTokens ?? usage.promptTokens ?? 0,
            output_tokens: usage.output_tokens ?? usage.outputTokens ?? usage.completionTokens ?? 0,
            total_tokens: usage.total_tokens ?? usage.totalTokens ?? 0,
            ...usage
        }
        // Calculate total if not provided
        if (!this.tokenUsage.total_tokens) {
            this.tokenUsage.total_tokens = this.tokenUsage.input_tokens + this.tokenUsage.output_tokens
        }
        return this
    }

    /**
     * Set the model name/identifier.
     */
    setModel(model: string): this {
        this.model = model
        return this
    }

    /**
     * Add a tool call record.
     */
    addToolCall(tool: INodeToolMetadata): this {
        this.calledTools.push(tool)
        return this
    }

    /**
     * Add multiple tool calls (e.g., from LangChain tool_calls array).
     */
    addToolCalls(tools: any[]): this {
        for (const tool of tools) {
            this.calledTools.push({
                name: tool.name || tool.toolName || 'unknown',
                input: tool.args || tool.input || tool.toolInput,
                output: tool.output || tool.toolOutput,
                success: !tool.error,
                error: tool.error,
                durationMs: tool.durationMs
            })
        }
        return this
    }

    /**
     * Set HTTP request/response metadata.
     */
    setHttpMetadata(metadata: INodeHttpMetadata): this {
        this.httpMetadata = metadata
        return this
    }

    /**
     * Set loop/iteration metadata.
     */
    setLoopMetadata(iteration: number, total?: number, itemIndex?: number): this {
        this.loopMetadata = { iteration, total, itemIndex }
        return this
    }

    /**
     * Add custom metadata specific to your node type.
     */
    addCustom(key: string, value: any): this {
        this.custom[key] = value
        return this
    }

    /**
     * Finish tracking and return the metadata object.
     * Call this at the end of node execution.
     *
     * @returns Object with timeMetadata and any other collected metadata.
     *          Spread this into your output object.
     */
    finish(): INodeExecutionMetadata {
        this.endTime = Date.now()

        const result: INodeExecutionMetadata = {
            timeMetadata: {
                start: this.startTime,
                end: this.endTime,
                delta: this.endTime - this.startTime
            }
        }

        if (this.tokenUsage) {
            result.usageMetadata = this.tokenUsage
        }

        if (this.model) {
            result.model = this.model
        }

        if (this.calledTools.length > 0) {
            result.calledTools = this.calledTools
        }

        if (this.httpMetadata) {
            result.httpMetadata = this.httpMetadata
        }

        if (this.loopMetadata) {
            result.loopMetadata = this.loopMetadata
        }

        if (Object.keys(this.custom).length > 0) {
            result.custom = this.custom
        }

        return result
    }

    /**
     * Get the current duration without finishing.
     * Useful for logging intermediate timing.
     */
    getCurrentDuration(): number {
        return Date.now() - this.startTime
    }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new metadata tracker for a node execution.
 *
 * @example
 * ```typescript
 * const tracker = createNodeMetadataTracker()
 * // ... execute node ...
 * return {
 *     output: { content },
 *     __nodeMetadata: tracker.finish()  // NOT inside output
 * }
 * ```
 */
export function createNodeMetadataTracker(): NodeMetadataTracker {
    return new NodeMetadataTracker()
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Create timing metadata from start and end times.
 * Use this if you're not using the tracker but want consistent timing format.
 */
export function createTimingMetadata(startTime: number, endTime?: number): INodeTimingMetadata {
    const end = endTime ?? Date.now()
    return {
        start: startTime,
        end: end,
        delta: end - startTime
    }
}

/**
 * Normalize token usage from various formats to the standard format.
 * Handles LangChain, OpenAI, and other common formats.
 */
export function normalizeTokenUsage(usage: Record<string, any>): INodeTokenUsage {
    return {
        input_tokens: usage.input_tokens ?? usage.inputTokens ?? usage.promptTokens ?? usage.prompt_tokens ?? 0,
        output_tokens: usage.output_tokens ?? usage.outputTokens ?? usage.completionTokens ?? usage.completion_tokens ?? 0,
        total_tokens: usage.total_tokens ?? usage.totalTokens ??
            ((usage.input_tokens ?? usage.inputTokens ?? usage.promptTokens ?? 0) +
             (usage.output_tokens ?? usage.outputTokens ?? usage.completionTokens ?? 0))
    }
}

/**
 * Create HTTP metadata from a fetch/axios response.
 */
export function createHttpMetadata(
    response: { status: number; statusText?: string; headers?: any },
    request?: { method?: string; url?: string },
    startTime?: number
): INodeHttpMetadata {
    return {
        method: request?.method,
        url: request?.url,
        statusCode: response.status,
        statusText: response.statusText,
        responseTimeMs: startTime ? Date.now() - startTime : undefined
    }
}
