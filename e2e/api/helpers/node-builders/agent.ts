/**
 * Agent node builder
 *
 * Creates Agent nodes with tool-calling capabilities,
 * configurable iterations, and memory settings.
 */

import { Position, LLMModelConfig } from './types'

export interface AgentNodeOptions {
    systemPrompt?: string
    tools?: string[]
    enableMemory?: boolean
    maxIterations?: number
    label?: string
}

const DEFAULT_AGENT_PROMPT = 'You are a helpful assistant. Respond with exactly one word.'

/**
 * Creates an Agent node definition.
 */
export function createAgentNode(
    id: string,
    position: Position,
    config: LLMModelConfig,
    options: AgentNodeOptions = {}
): object {
    const {
        systemPrompt = DEFAULT_AGENT_PROMPT,
        tools = [],
        enableMemory = false,
        maxIterations = 3,
        label = 'Agent'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'agentAgentflow',
            version: 2.2,
            type: 'Agent',
            color: '#4DD0E1',
            baseClasses: ['Agent'],
            category: 'Agent Flows',
            inputs: {
                agentModel: config.model,
                agentModelConfig: config.modelConfig,
                agentMessages: [{ role: 'system', content: systemPrompt }],
                agentTools: tools,
                agentEnableMemory: enableMemory,
                agentMaxIterations: maxIterations,
                agentReturnResponseAs: 'userMessage'
            },
            outputAnchors: [{ id: `${id}-output-agentAgentflow`, label: 'Agent', name: 'agentAgentflow' }]
        }
    }
}
