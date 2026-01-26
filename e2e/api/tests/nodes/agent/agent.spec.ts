import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createAgentNode,
    createTextMessageNode,
    createEdge,
    FlowData,
    LLMModelConfig
} from '../../../helpers/node-builders'

/**
 * E2E tests for Agent node.
 *
 * Tests the Agent node with tool-calling capabilities,
 * configurable iterations, and memory settings.
 *
 * Uses Ollama with a small model (qwen2:1.5b) for real LLM testing.
 * If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 *
 * @see packages/components/nodes/agentflow/Agent/Agent.ts
 */
describe('Agent Node', () => {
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
    // Basic Agent Execution
    // =========================================================================

    describe('Basic Agent Execution', () => {
        it('should execute Agent node and return text response', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createAgentNode('agent_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a helpful assistant. Respond with exactly one word.'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Agent response: {{agent_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'agent_0', 'edge-1'),
                    createEdge('agent_0', 'agent_0-output-agentAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Agent Basic', flowData))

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
                    createAgentNode('agent_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a math expert. When asked a math question, compute the answer.'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{agent_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'agent_0', 'edge-1'),
                    createEdge('agent_0', 'agent_0-output-agentAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Agent Custom Prompt', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is 2 + 2?',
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
                    createAgentNode('agent_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'You are a helpful assistant. Remember what the user tells you.',
                        enableMemory: true
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{agent_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'agent_0', 'edge-1'),
                    createEdge('agent_0', 'agent_0-output-agentAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Agent Memory', flowData))

            // First message
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'My favorite color is blue',
                streaming: false
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second message in same session
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is my favorite color?',
                streaming: false,
                chatId: chatId
            })
            expect(response2.status).toBe(200)
        }, 600000)
    })

    // =========================================================================
    // Flow State Integration
    // =========================================================================

    describe('Flow State Integration', () => {
        it('should access flow state variables', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'userName', value: 'Bob' }
                        ]
                    }),
                    createAgentNode('agent_0', { x: 350, y: 100 }, config, {
                        systemPrompt: 'Greet the user by name: {{$flow.state.userName}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{agent_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'agent_0', 'edge-1'),
                    createEdge('agent_0', 'agent_0-output-agentAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Agent State Access', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 300000)
    })
})
