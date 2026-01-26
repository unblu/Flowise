/**
 * Condition Agent node builder
 *
 * Creates ConditionAgent nodes for LLM-based routing
 * that classifies user intent into scenarios.
 */

import { Position, LLMModelConfig } from './types'

export interface ConditionAgentScenario {
    scenario: string
}

export interface ConditionAgentNodeOptions {
    instructions?: string
    input?: string
    label?: string
}

/**
 * Creates a ConditionAgent node definition (LLM-based routing).
 */
export function createConditionAgentNode(
    id: string,
    position: Position,
    config: LLMModelConfig,
    scenarios: ConditionAgentScenario[],
    options: ConditionAgentNodeOptions = {}
): object {
    const {
        instructions = 'Classify the user intent.',
        input = '{{question}}',
        label = 'Condition Agent'
    } = options

    const numOutputs = scenarios.length + 1 // scenarios + else branch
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
            name: 'conditionAgentAgentflow',
            version: 1.1,
            type: 'ConditionAgent',
            color: '#ff8fab',
            baseClasses: ['ConditionAgent'],
            category: 'Agent Flows',
            inputs: {
                conditionAgentModel: config.model,
                conditionAgentModelConfig: config.modelConfig,
                conditionAgentInstructions: instructions,
                conditionAgentInput: input,
                conditionAgentScenarios: scenarios
            },
            outputAnchors
        }
    }
}
