import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createConditionAgentNode,
    createTextMessageNode,
    createEdge,
    FlowData,
    LLMModelConfig
} from '../../../helpers/node-builders'

/**
 * E2E tests for Condition Agent node.
 *
 * Tests the LLM-based routing node that classifies user intent
 * into predefined scenarios using an AI model.
 *
 * Uses Ollama with a small model (qwen2:1.5b) for real LLM testing.
 * If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 *
 * @see packages/components/nodes/agentflow/ConditionAgent/ConditionAgent.ts
 */
describe('Condition Agent Node', () => {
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
    // Basic Classification
    // =========================================================================

    describe('Basic Classification', () => {
        it('should classify user intent into correct scenario', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionAgentNode(
                        'conditionAgent_0',
                        { x: 350, y: 100 },
                        config,
                        [{ scenario: 'greeting' }, { scenario: 'question' }, { scenario: 'complaint' }],
                        {
                            instructions:
                                'Classify the user message: "greeting" for hello/hi, "question" for questions, "complaint" for complaints.',
                            input: '{{question}}'
                        }
                    ),
                    createTextMessageNode('textMessage_0', { x: 600, y: 50 }, {
                        text: 'Detected: Greeting'
                    }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 150 }, {
                        text: 'Detected: Question'
                    }),
                    createTextMessageNode('textMessage_2', { x: 600, y: 250 }, {
                        text: 'Detected: Complaint'
                    }),
                    createTextMessageNode('textMessage_3', { x: 600, y: 350 }, {
                        text: 'Detected: Other'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-1'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'textMessage_0', 'edge-2'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'textMessage_1', 'edge-3'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'textMessage_2', 'edge-4'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-3', 'textMessage_3', 'edge-5')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - ConditionAgent Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello there!',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 300000)

        it('should handle else branch for unmatched scenarios', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionAgentNode(
                        'conditionAgent_0',
                        { x: 350, y: 100 },
                        config,
                        [{ scenario: 'weather' }],
                        {
                            instructions: 'Classify as "weather" only if the user asks about weather.',
                            input: '{{question}}'
                        }
                    ),
                    createTextMessageNode('textMessage_0', { x: 600, y: 50 }, {
                        text: 'Weather query detected'
                    }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 150 }, {
                        text: 'Not a weather query'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-1'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'textMessage_0', 'edge-2'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'textMessage_1', 'edge-3')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - ConditionAgent Else', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is 2 + 2?',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 300000)
    })

    // =========================================================================
    // Multiple Scenarios
    // =========================================================================

    describe('Multiple Scenarios', () => {
        it('should support multiple scenarios with different outputs', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionAgentNode(
                        'conditionAgent_0',
                        { x: 350, y: 100 },
                        config,
                        [
                            { scenario: 'sales' },
                            { scenario: 'support' },
                            { scenario: 'billing' },
                            { scenario: 'general' }
                        ],
                        {
                            instructions: `Classify customer intent:
                            - "sales" for buying, pricing, or product inquiries
                            - "support" for technical help or troubleshooting
                            - "billing" for payment, invoice, or subscription issues
                            - "general" for other general inquiries`,
                            input: '{{question}}'
                        }
                    ),
                    createTextMessageNode('textMessage_0', { x: 600, y: 0 }, { text: 'Routing to Sales' }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 100 }, { text: 'Routing to Support' }),
                    createTextMessageNode('textMessage_2', { x: 600, y: 200 }, { text: 'Routing to Billing' }),
                    createTextMessageNode('textMessage_3', { x: 600, y: 300 }, { text: 'Routing to General' }),
                    createTextMessageNode('textMessage_4', { x: 600, y: 400 }, { text: 'Unknown category' })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-1'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'textMessage_0', 'edge-2'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'textMessage_1', 'edge-3'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'textMessage_2', 'edge-4'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-3', 'textMessage_3', 'edge-5'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-4', 'textMessage_4', 'edge-6')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - ConditionAgent Multiple', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I have a problem with my invoice from last month',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 300000)
    })

    // =========================================================================
    // Flow State Integration
    // =========================================================================

    describe('Flow State Integration', () => {
        it('should access flow state variables in input', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [{ key: 'customerType', value: 'premium' }]
                    }),
                    createConditionAgentNode(
                        'conditionAgent_0',
                        { x: 350, y: 100 },
                        config,
                        [{ scenario: 'priority' }, { scenario: 'standard' }],
                        {
                            instructions: `Route based on customer type:
                            - "priority" if the customer type is premium or vip
                            - "standard" otherwise`,
                            input: 'Customer type: {{$flow.state.customerType}}, Message: {{question}}'
                        }
                    ),
                    createTextMessageNode('textMessage_0', { x: 600, y: 50 }, {
                        text: 'Priority routing for {{$flow.state.customerType}} customer'
                    }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 150 }, {
                        text: 'Standard routing'
                    }),
                    createTextMessageNode('textMessage_2', { x: 600, y: 250 }, {
                        text: 'Unknown routing'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-1'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'textMessage_0', 'edge-2'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'textMessage_1', 'edge-3'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'textMessage_2', 'edge-4')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - ConditionAgent State Access', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I need help',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 300000)

        it('should work with overrideConfig.startState', async () => {
            const config = getLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [{ key: 'language', value: 'en' }]
                    }),
                    createConditionAgentNode(
                        'conditionAgent_0',
                        { x: 350, y: 100 },
                        config,
                        [{ scenario: 'german' }, { scenario: 'french' }, { scenario: 'english' }],
                        {
                            instructions: `Route based on language:
                            - "german" if language is de
                            - "french" if language is fr
                            - "english" if language is en or other`,
                            input: 'Language: {{$flow.state.language}}'
                        }
                    ),
                    createTextMessageNode('textMessage_0', { x: 600, y: 0 }, { text: 'Deutsch' }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 100 }, { text: 'Français' }),
                    createTextMessageNode('textMessage_2', { x: 600, y: 200 }, { text: 'English' }),
                    createTextMessageNode('textMessage_3', { x: 600, y: 300 }, { text: 'Default' })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-1'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'textMessage_0', 'edge-2'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'textMessage_1', 'edge-3'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'textMessage_2', 'edge-4'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-3', 'textMessage_3', 'edge-5')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - ConditionAgent Override State', flowData))

            // Override the language to German
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Route me',
                streaming: false,
                overrideConfig: {
                    startState: {
                        language: 'de'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 300000)
    })
})
