/**
 * Tool node builder
 *
 * Creates Tool nodes for executing external tools
 * with configurable input arguments.
 */

import { Position } from './types'

export interface ToolInputArg {
    inputArgName: string
    inputArgValue: string
}

export interface ToolNodeOptions {
    selectedTool: string
    toolConfig?: Record<string, unknown>
    inputArgs?: ToolInputArg[]
    label?: string
}

/**
 * Creates a Tool node definition.
 * Note: The tool must be available in the system.
 */
export function createToolNode(
    id: string,
    position: Position,
    options: ToolNodeOptions
): object {
    const {
        selectedTool,
        toolConfig = {},
        inputArgs = [],
        label = 'Tool'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'toolAgentflow',
            version: 1.1,
            type: 'Tool',
            color: '#d4a373',
            baseClasses: ['Tool'],
            category: 'Agent Flows',
            inputs: {
                toolAgentflowSelectedTool: selectedTool,
                toolAgentflowSelectedToolConfig: toolConfig,
                toolInputArgs: inputArgs
            },
            outputAnchors: [{ id: `${id}-output-toolAgentflow`, label: 'Tool', name: 'toolAgentflow' }]
        }
    }
}
