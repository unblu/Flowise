/**
 * Loop node builder
 *
 * Creates Loop nodes for iterating back to a previous node
 * with configurable max iterations and fallback message.
 */

import { Position } from './types'

export interface LoopNodeOptions {
    loopBackToNodeId: string
    loopBackToNodeLabel: string
    maxLoopCount?: number
    fallbackMessage?: string
    label?: string
}

/**
 * Creates a Loop node definition.
 */
export function createLoopNode(
    id: string,
    position: Position,
    options: LoopNodeOptions
): object {
    const {
        loopBackToNodeId,
        loopBackToNodeLabel,
        maxLoopCount = 5,
        fallbackMessage,
        label = 'Loop'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'loopAgentflow',
            version: 1.1,
            type: 'Loop',
            color: '#FFA07A',
            hideOutput: true,
            baseClasses: ['Loop'],
            category: 'Agent Flows',
            inputs: {
                loopBackToNode: `${loopBackToNodeId}-${loopBackToNodeLabel}`,
                maxLoopCount,
                ...(fallbackMessage && { fallbackMessage })
            }
        }
    }
}
