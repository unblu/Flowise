/**
 * Dialog Bot Start (UnbluBotStart) node builder
 *
 * A specialized start node for Unblu integrations with predefined
 * conversation state variables and state persistence enabled by default.
 */

import { Position } from './types'

export interface DialogBotStartOptions {
    inputType?: 'chatInput' | 'formInput'
    ephemeralMemory?: boolean
    additionalState?: Array<{ key: string; value: string }>
    formTitle?: string
    formDescription?: string
    formInputTypes?: Array<{ type: string; label: string; name: string }>
    label?: string
}

/**
 * Creates a DialogBotStart (UnbluBotStart) node definition.
 */
export function createDialogBotStartNode(
    id: string,
    position: Position,
    options: DialogBotStartOptions = {}
): object {
    const {
        inputType = 'chatInput',
        ephemeralMemory = false,
        additionalState = [],
        label = 'Dialog Bot Start'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'unbluBotStartAgentflow',
            version: 1.0,
            type: 'Start',
            color: '#00A3E0',
            hideInput: true,
            baseClasses: ['Start'],
            category: 'Start nodes',
            inputs: {
                startInputType: inputType,
                startEphemeralMemory: ephemeralMemory,
                startState: additionalState,
                ...(options.formTitle && { formTitle: options.formTitle }),
                ...(options.formDescription && { formDescription: options.formDescription }),
                ...(options.formInputTypes && { formInputTypes: options.formInputTypes })
            },
            outputAnchors: [{ id: `${id}-output-unbluBotStartAgentflow`, label: 'Start', name: 'unbluBotStartAgentflow' }]
        }
    }
}
