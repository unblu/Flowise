/**
 * Iteration node builder
 *
 * Creates Iteration nodes for processing arrays
 * by executing child nodes for each element.
 */

import { Position } from './types'

export interface IterationNodeOptions {
    iterationInput: string
    label?: string
}

/**
 * Creates an Iteration node definition.
 */
export function createIterationNode(
    id: string,
    position: Position,
    options: IterationNodeOptions
): object {
    const { iterationInput, label = 'Iteration' } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'iterationAgentflow',
            version: 1.0,
            type: 'Iteration',
            color: '#9C89B8',
            baseClasses: ['Iteration'],
            category: 'Agent Flows',
            inputs: {
                iterationInput
            },
            outputAnchors: [{ id: `${id}-output-iterationAgentflow`, label: 'Iteration', name: 'iterationAgentflow' }]
        }
    }
}
