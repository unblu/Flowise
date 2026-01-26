/**
 * LLM node builder
 *
 * Creates LLM nodes for text generation with configurable
 * system prompts, memory, and model settings.
 */

import { Position, LLMModelConfig } from './types'

export interface LLMNodeOptions {
    systemPrompt?: string
    enableMemory?: boolean
    label?: string
}

const DEFAULT_LLM_PROMPT = 'You are a helpful assistant. Respond with exactly one word.'

/**
 * Creates an LLM node definition.
 */
export function createLLMNode(
    id: string,
    position: Position,
    config: LLMModelConfig,
    options: LLMNodeOptions = {}
): object {
    const {
        systemPrompt = DEFAULT_LLM_PROMPT,
        enableMemory = false,
        label = 'LLM'
    } = options

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'llmAgentflow',
            version: 1.0,
            type: 'LLM',
            color: '#64B5F6',
            baseClasses: ['LLM'],
            category: 'Agent Flows',
            inputs: {
                llmModel: config.model,
                llmModelConfig: config.modelConfig,
                llmMessages: [{ role: 'system', content: systemPrompt }],
                llmEnableMemory: enableMemory,
                llmUserMessage: enableMemory ? '{{question}}' : '',
                llmReturnResponseAs: 'userMessage'
            },
            outputAnchors: [{ id: `${id}-output-llmAgentflow`, label: 'LLM', name: 'llmAgentflow' }]
        }
    }
}
