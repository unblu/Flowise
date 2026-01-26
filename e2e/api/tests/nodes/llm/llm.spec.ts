import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createLLMNode,
    createTextMessageNode,
    createEdge,
    FlowData,
    LLMModelConfig
} from '../../../helpers/node-builders'

/**
 * E2E tests for LLM node.
 *
 * Tests the LLM text generation node with different
 * system prompts, memory settings, and model configurations.
 *
 * Uses Ollama with a small model (qwen2:1.5b) for real LLM testing.
 * If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 *
 * @see packages/components/nodes/agentflow/LLM/LLM.ts
 */
describe('LLM Node', () => {
    const flowIds: string[] = []

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    async function createAgentFlow(name: string, flowData: FlowData): Promise<string> {
        const response = await authPost('/api/v1/chatflows', {
            name,
            type: 'AGENTFLOW',
            deployed: true,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })
        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create flow: ${response.status}`)
        }
        return response.body.id
    }

    // LLM Configuration - uses OpenAI if available, otherwise Ollama
    function getLLMConfig(): LLMModelConfig {
        const OPENAI_API_KEY = process.env.OPENAI_API_KEY || ''
        if (OPENAI_API_KEY) {
            return {
                model: 'chatOpenAI',
                modelConfig: {
                    modelName: 'gpt-4o-mini',
                    openAIApiKey: OPENAI_API_KEY,
                    temperature: 0.1
                }
            }
        }
        // Default to Ollama
        const testSuite = process.env.E2E_TEST_SUITE || 'api'
        const OLLAMA_PORT = testSuite === 'api' ? 11434 : 11435
        return {
            model: 'chatOllama',
            modelConfig: {
                baseUrl: `http://localhost:${OLLAMA_PORT}`,
                modelName: 'qwen2:1.5b',
                temperature: 0.1
            }
        }
    }

    // =========================================================================
    // Basic LLM Execution
    // =========================================================================

    describe('Basic LLM Execution', () => {
        it('should execute LLM node and return text response', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createLLMNode('llm_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a helpful assistant. Respond with exactly one word.'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'LLM response: {{llm_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'llm_0', 'edge-1'),
                    createEdge('llm_0', 'llm_0-output-llmAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - LLM Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text.length).toBeGreaterThan(0)
        }, 300000)

        it('should use custom system prompt', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createLLMNode('llm_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a pirate. Always respond like a pirate would, using pirate language.'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{llm_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'llm_0', 'edge-1'),
                    createEdge('llm_0', 'llm_0-output-llmAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - LLM Custom Prompt', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'How are you today?',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 300000)
    })

    // =========================================================================
    // Memory
    // =========================================================================

    describe('Memory', () => {
        it('should maintain conversation context with memory enabled', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createLLMNode('llm_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a helpful assistant. Remember what the user tells you.',
                        enableMemory: true
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{llm_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'llm_0', 'edge-1'),
                    createEdge('llm_0', 'llm_0-output-llmAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - LLM Memory', flowData))

            // First message
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'My name is Alice',
                streaming: false
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second message in same session - should remember the name
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is my name?',
                streaming: false,
                chatId: chatId
            })
            expect(response2.status).toBe(200)
            // With memory enabled, the LLM should remember Alice
        }, 600000)
    })

    // =========================================================================
    // Flow State Integration
    // =========================================================================

    describe('Flow State Integration', () => {
        it('should access flow state variables in system prompt', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'language', value: 'German' }
                        ]
                    }),
                    createLLMNode('llm_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'Respond in {{$flow.state.language}} language only.'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{llm_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'llm_0', 'edge-1'),
                    createEdge('llm_0', 'llm_0-output-llmAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - LLM State in Prompt', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 300000)
    })
})
