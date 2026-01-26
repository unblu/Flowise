/**
 * CustomFunction node builder
 *
 * Creates CustomFunction nodes for executing
 * arbitrary JavaScript code within the flow.
 */

import { Position } from './types'

export interface CustomFunctionInputVariable {
    variableName: string
    variableValue: string
}

export interface CustomFunctionNodeOptions {
    code: string
    inputVariables?: CustomFunctionInputVariable[]
    updateState?: Array<{ key: string; value: string }>
    label?: string
}

/**
 * Creates a CustomFunction node definition.
 */
export function createCustomFunctionNode(
    id: string,
    position: Position,
    options: CustomFunctionNodeOptions
): object {
    const {
        code,
        inputVariables = [],
        updateState,
        label = 'Custom Function'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'customFunctionAgentflow',
            version: 1.0,
            type: 'CustomFunction',
            color: '#E4B7FF',
            baseClasses: ['CustomFunction'],
            category: 'Agent Flows',
            inputs: {
                customFunctionJavascriptFunction: code,
                customFunctionInputVariables: inputVariables,
                ...(updateState && { customFunctionUpdateState: updateState })
            },
            outputAnchors: [{ id: `${id}-output-customFunctionAgentflow`, label: 'CustomFunction', name: 'customFunctionAgentflow' }]
        }
    }
}
