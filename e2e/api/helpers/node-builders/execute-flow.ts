/**
 * ExecuteFlow node builder
 *
 * Creates ExecuteFlow nodes for calling subflows
 * from a parent agentflow.
 */

import { Position } from './types'

export interface ExecuteFlowNodeOptions {
    input?: string
    label?: string
}

/**
 * Creates an ExecuteFlow node definition.
 */
export function createExecuteFlowNode(
    id: string,
    position: Position,
    subflowId: string,
    options: ExecuteFlowNodeOptions = {}
): object {
    const { input = '{{question}}', label = 'Execute Subflow' } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'executeFlowAgentflow',
            version: 2.0,
            type: 'ExecuteFlow',
            color: '#a3b18a',
            baseClasses: ['ExecuteFlow'],
            category: 'Flow Control',
            inputs: {
                executeFlowSelectedFlow: subflowId,
                executeFlowInput: input
            },
            outputAnchors: [{ id: `${id}-output-executeFlowAgentflow`, label: 'ExecuteFlow', name: 'executeFlowAgentflow' }]
        }
    }
}
