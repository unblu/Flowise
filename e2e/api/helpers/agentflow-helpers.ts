import { authPost, authDelete } from './auth'

/**
 * Shared utilities for creating AgentFlow test flows.
 *
 * This module provides reusable flow builders and configuration helpers
 * for E2E tests involving LLM, Agent, and ExecuteFlow nodes.
 */

// =============================================================================
// LLM Provider Configuration
// =============================================================================

const OPENAI_API_KEY = process.env.OPENAI_API_KEY || ''
export const USE_OPENAI = Boolean(OPENAI_API_KEY)

const OLLAMA_BASE_URL = 'http://localhost:11434'
const OLLAMA_MODEL = 'qwen2:1.5b'
const OPENAI_MODEL = 'gpt-4o-mini'

export interface LLMModelConfig {
    model: string
    modelConfig: Record<string, unknown>
}

/**
 * Returns LLM configuration for test flows.
 * Uses OpenAI if OPENAI_API_KEY is set, otherwise Ollama.
 */
export function getLLMConfig(): LLMModelConfig {
    if (USE_OPENAI) {
        return {
            model: 'chatOpenAI',
            modelConfig: {
                modelName: OPENAI_MODEL,
                openAIApiKey: OPENAI_API_KEY,
                temperature: 0.1
            }
        }
    }
    return {
        model: 'chatOllama',
        modelConfig: {
            baseUrl: OLLAMA_BASE_URL,
            modelName: OLLAMA_MODEL,
            temperature: 0.1
        }
    }
}

// =============================================================================
// Flow Node Builders
// =============================================================================

interface Position {
    x: number
    y: number
}

/**
 * Creates a Start node definition.
 */
export function createStartNode(id: string, position: Position): object {
    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label: 'Start',
            name: 'startAgentflow',
            version: 1.1,
            type: 'Start',
            color: '#7EE787',
            hideInput: true,
            baseClasses: ['Start'],
            category: 'Agent Flows',
            inputs: { startInputType: 'chatInput' },
            outputAnchors: [{ id: `${id}-output-startAgentflow`, label: 'Start', name: 'startAgentflow' }]
        }
    }
}

/**
 * Creates a DirectReply node definition.
 */
export function createDirectReplyNode(
    id: string,
    position: Position,
    message: string,
    options: { hideOutput?: boolean; label?: string } = {}
): object {
    const { hideOutput = true, label = 'Direct Reply' } = options
    const outputAnchors = hideOutput
        ? undefined
        : [{ id: `${id}-output-directReplyAgentflow`, label: 'DirectReply', name: 'directReplyAgentflow' }]

    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label,
            name: 'directReplyAgentflow',
            version: 1,
            type: 'DirectReply',
            color: '#4DDBBB',
            hideOutput,
            baseClasses: ['DirectReply'],
            category: 'Agent Flows',
            inputs: { directReplyMessage: message },
            ...(outputAnchors && { outputAnchors })
        }
    }
}

/**
 * Creates an ExecuteFlow node definition.
 */
export function createExecuteFlowNode(
    id: string,
    position: Position,
    subflowId: string,
    input: string = '{{question}}'
): object {
    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label: 'Execute Subflow',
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

/**
 * Creates an LLM node definition.
 */
export function createLLMNode(id: string, position: Position, config: LLMModelConfig): object {
    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label: 'LLM',
            name: 'llmAgentflow',
            version: 1.0,
            type: 'LLM',
            color: '#64B5F6',
            baseClasses: ['LLM'],
            category: 'Agent Flows',
            inputs: {
                llmModel: config.model,
                llmModelConfig: config.modelConfig,
                llmMessages: [{ role: 'system', content: 'You are a helpful assistant. Respond with exactly one word.' }],
                llmEnableMemory: false,
                llmReturnResponseAs: 'userMessage'
            },
            outputAnchors: [{ id: `${id}-output-llmAgentflow`, label: 'LLM', name: 'llmAgentflow' }]
        }
    }
}

/**
 * Creates an Agent node definition.
 */
export function createAgentNode(id: string, position: Position, config: LLMModelConfig): object {
    return {
        id,
        type: 'agentFlow',
        position,
        data: {
            id,
            label: 'Agent',
            name: 'agentAgentflow',
            version: 2.2,
            type: 'Agent',
            color: '#4DD0E1',
            baseClasses: ['Agent'],
            category: 'Agent Flows',
            inputs: {
                agentModel: config.model,
                agentModelConfig: config.modelConfig,
                agentMessages: [{ role: 'system', content: 'You are a helpful assistant. Respond with exactly one word.' }],
                agentTools: [],
                agentEnableMemory: false,
                agentMaxIterations: 3,
                agentReturnResponseAs: 'userMessage'
            },
            outputAnchors: [{ id: `${id}-output-agentAgentflow`, label: 'Agent', name: 'agentAgentflow' }]
        }
    }
}

/**
 * Creates an edge between two nodes.
 */
export function createEdge(
    sourceId: string,
    sourceHandle: string,
    targetId: string,
    edgeId: string
): object {
    return {
        source: sourceId,
        sourceHandle,
        target: targetId,
        targetHandle: targetId,
        type: 'agentFlow',
        id: edgeId
    }
}

// =============================================================================
// Flow Builders
// =============================================================================

export interface FlowData {
    nodes: object[]
    edges: object[]
}

/**
 * Creates and deploys an AgentFlow via the API.
 * Returns the created flow ID.
 */
export async function createAgentFlow(name: string, flowData: FlowData): Promise<string> {
    const response = await authPost('/api/v1/chatflows', {
        name,
        type: 'AGENTFLOW',
        deployed: true,
        isPublic: false,
        flowData: JSON.stringify(flowData)
    })

    if (response.status !== 200 && response.status !== 201) {
        throw new Error(`Failed to create flow "${name}": ${response.status} - ${JSON.stringify(response.body)}`)
    }

    return response.body.id
}

/**
 * Deletes flows by ID, ignoring errors (for cleanup).
 */
export async function deleteFlows(flowIds: string[]): Promise<void> {
    for (const id of flowIds) {
        await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
    }
}

// =============================================================================
// Pre-built Flow Templates
// =============================================================================

/**
 * Creates a subflow with Start -> LLM -> DirectReply
 */
export async function createSubflowWithLLM(name: string): Promise<string> {
    const config = getLLMConfig()
    const flowData: FlowData = {
        nodes: [
            createStartNode('startAgentflow_0', { x: 100, y: 100 }),
            createLLMNode('llmAgentflow_0', { x: 350, y: 100 }, config),
            createDirectReplyNode('directReplyAgentflow_0', { x: 600, y: 100 }, 'LLM Response: {{llmAgentflow_0}}')
        ],
        edges: [
            createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'llmAgentflow_0', 'edge-start-to-llm'),
            createEdge('llmAgentflow_0', 'llmAgentflow_0-output-llmAgentflow', 'directReplyAgentflow_0', 'edge-llm-to-reply')
        ]
    }
    return createAgentFlow(name, flowData)
}

/**
 * Creates a subflow with Start -> Agent -> DirectReply
 */
export async function createSubflowWithAgent(name: string): Promise<string> {
    const config = getLLMConfig()
    const flowData: FlowData = {
        nodes: [
            createStartNode('startAgentflow_0', { x: 100, y: 100 }),
            createAgentNode('agentAgentflow_0', { x: 350, y: 100 }, config),
            createDirectReplyNode('directReplyAgentflow_0', { x: 600, y: 100 }, 'Agent Response: {{agentAgentflow_0}}')
        ],
        edges: [
            createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'agentAgentflow_0', 'edge-start-to-agent'),
            createEdge('agentAgentflow_0', 'agentAgentflow_0-output-agentAgentflow', 'directReplyAgentflow_0', 'edge-agent-to-reply')
        ]
    }
    return createAgentFlow(name, flowData)
}

/**
 * Creates a parent flow with Start -> ExecuteFlow -> DirectReply
 */
export async function createParentFlowWithExecuteFlow(name: string, subflowId: string): Promise<string> {
    const flowData: FlowData = {
        nodes: [
            createStartNode('startAgentflow_0', { x: 100, y: 100 }),
            createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, subflowId),
            createDirectReplyNode('directReplyAgentflow_0', { x: 600, y: 100 }, 'Parent received: {{executeFlowAgentflow_0}}')
        ],
        edges: [
            createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'executeFlowAgentflow_0', 'edge-start-to-executeflow'),
            createEdge('executeFlowAgentflow_0', 'executeFlowAgentflow_0-output-executeFlowAgentflow', 'directReplyAgentflow_0', 'edge-executeflow-to-reply')
        ]
    }
    return createAgentFlow(name, flowData)
}

/**
 * Creates an orchestrator-style parent flow with Start -> DirectReply -> ExecuteFlow -> DirectReply
 */
export async function createOrchestratorStyleParentFlow(name: string, subflowId: string): Promise<string> {
    const flowData: FlowData = {
        nodes: [
            createStartNode('startAgentflow_0', { x: 100, y: 100 }),
            createDirectReplyNode('directReplyAgentflow_orchestrator', { x: 350, y: 100 }, 'Processing your request: {{question}}', { hideOutput: false, label: 'Orchestrator Reply' }),
            createExecuteFlowNode('executeFlowAgentflow_0', { x: 600, y: 100 }, subflowId),
            createDirectReplyNode('directReplyAgentflow_final', { x: 850, y: 100 }, 'Final result: {{executeFlowAgentflow_0}}', { label: 'Final Reply' })
        ],
        edges: [
            createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'directReplyAgentflow_orchestrator', 'edge-start-to-orchestrator'),
            createEdge('directReplyAgentflow_orchestrator', 'directReplyAgentflow_orchestrator-output-directReplyAgentflow', 'executeFlowAgentflow_0', 'edge-orchestrator-to-executeflow'),
            createEdge('executeFlowAgentflow_0', 'executeFlowAgentflow_0-output-executeFlowAgentflow', 'directReplyAgentflow_final', 'edge-executeflow-to-final')
        ]
    }
    return createAgentFlow(name, flowData)
}
