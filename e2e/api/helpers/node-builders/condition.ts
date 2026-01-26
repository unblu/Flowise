/**
 * Condition node builder
 *
 * Creates Condition nodes for rule-based routing
 * with multiple output branches.
 */

import { Position } from './types'

/**
 * Condition rule for the Condition node.
 *
 * Supported operations by type:
 * - string: 'contains', 'notContains', 'endsWith', 'equal', 'notEqual', 'regex', 'startsWith', 'isEmpty', 'notEmpty'
 * - number: 'smaller', 'smallerEqual', 'equal', 'notEqual', 'larger', 'largerEqual', 'isEmpty', 'notEmpty'
 * - boolean: 'equal', 'notEqual'
 */
export interface ConditionRule {
    type: 'string' | 'number' | 'boolean'
    value1: string
    operation: string
    value2?: string
}

export interface ConditionNodeOptions {
    label?: string
}

/**
 * Creates a Condition node definition.
 */
export function createConditionNode(
    id: string,
    position: Position,
    conditions: ConditionRule[],
    options: ConditionNodeOptions = {}
): object {
    const { label = 'Condition' } = options
    const numOutputs = conditions.length + 1 // conditions + else branch
    const outputAnchors = Array.from({ length: numOutputs }, (_, i) => ({
        id: `${id}-output-${i}`,
        label: `${i}`,
        name: `${i}`
    }))

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'conditionAgentflow',
            version: 1.0,
            type: 'Condition',
            color: '#FFB938',
            baseClasses: ['Condition'],
            category: 'Agent Flows',
            inputs: { conditions },
            outputAnchors
        }
    }
}
