/**
 * FinishDialog node builder
 *
 * Creates FinishDialog nodes for ending the conversation
 * with a specific reason (handoff, solved, aborted).
 */

import { Position } from './types'

export type FinishDialogReason = 'HAND_OFF' | 'SOLVED' | 'ABORTED'

export interface FinishDialogNodeOptions {
    reason?: FinishDialogReason
    label?: string
}

/**
 * Creates a FinishDialog node definition.
 */
export function createFinishDialogNode(
    id: string,
    position: Position,
    options: FinishDialogNodeOptions = {}
): object {
    const { reason = 'SOLVED', label = 'Finish Dialog' } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'finishDialogAgentflow',
            version: 1.0,
            type: 'FinishDialog',
            color: '#d32f2f',
            hideOutput: true,
            baseClasses: ['FinishDialog'],
            category: 'Flow Control',
            inputs: {
                reason
            }
        }
    }
}
