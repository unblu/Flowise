import type { ICommonObject, INode, INodeData } from '../../src/Interface'
import { getStateFromInput } from '../agentflow/utils'
import { TOOL_ARGS_PREFIX } from '../../src/agents'

/**
 * Abstract base class for Unblu tool nodes that provides LangGraph-compatible execution.
 *
 * Subclasses must implement:
 * - init(): Returns the tool instances
 * - transformNodeInputsToToolArgs(): Extracts tool arguments from node inputs
 */
export abstract class BaseUnbluToolNode implements INode {
    abstract label: string
    abstract name: string
    abstract version: number
    abstract type: string
    abstract icon: string
    abstract category: string
    abstract description: string
    abstract baseClasses: string[]

    /**
     * Initialize and return the tool instances.
     * Must be implemented by subclasses.
     */
    abstract init(nodeData: INodeData, input: string, options: ICommonObject): Promise<any>

    /**
     * Extract tool arguments from node inputs.
     * Must be implemented by subclasses.
     */
    abstract transformNodeInputsToToolArgs(nodeData: INodeData): Record<string, any>

    /**
     * LangGraph-compatible execution.
     *
     * Executes all tools returned by init() and returns combined results.
     * Returns a state update with:
     * - state: Current flow state
     * - output: Combined tool execution results
     */
    async run(nodeData: INodeData, input: string | ICommonObject, options: ICommonObject): Promise<any> {
        // Get state from LangGraph input
        const state = getStateFromInput(input)

        // Get the tools from init()
        const tools = await this.init(nodeData, '', options)

        // Get the tool arguments from node inputs
        const toolArgs = this.transformNodeInputsToToolArgs(nodeData)

        // Execute all tools and combine results
        const results: string[] = []
        for (const tool of tools) {
            try {
                let result = await tool._call(toolArgs)
                // Strip TOOL_ARGS_PREFIX suffix if present (used for UI display in agent context)
                if (typeof result === 'string' && result.includes(TOOL_ARGS_PREFIX)) {
                    result = result.split(TOOL_ARGS_PREFIX)[0]
                }
                results.push(result)
            } catch (error: any) {
                results.push(`Error executing ${tool.name}: ${error.message}`)
            }
        }

        const output = results.join('\n\n')

        // Return LangGraph-compatible state update
        return {
            state,
            output: {
                content: output
            }
        }
    }
}
