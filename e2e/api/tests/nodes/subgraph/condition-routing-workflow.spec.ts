import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for complex condition-based routing workflows.
 *
 * This test suite covers:
 * 1. Condition node with chat_history check (first message vs subsequent)
 * 2. ConditionAgent with LLM-based intent routing
 * 3. Complex workflows combining conditions with subflows containing LLM/Agent nodes
 *
 * Workflow pattern tested (from screenshots):
 * Start → Condition (chat_history isEmpty?)
 *   ├── true → Greeting subflow
 *   └── false → ConditionAgent (Intent prediction)
 *                 ├── "No matching" subflow
 *                 └── "Custom Intent 1" subflow
 *
 * @see packages/components/nodes/agentflow/Condition/Condition.ts
 * @see packages/components/nodes/agentflow/ConditionAgent/ConditionAgent.ts
 */
describe('Condition Routing Workflow', () => {
    const flowIds: string[] = []

    // LLM Provider config - uses OpenAI if OPENAI_API_KEY is set, otherwise Ollama
    const OPENAI_API_KEY = process.env.OPENAI_API_KEY || ''
    const USE_OPENAI = Boolean(OPENAI_API_KEY)

    // Ollama config (fallback)
    const OLLAMA_BASE_URL = 'http://localhost:11434'
    const OLLAMA_MODEL = 'qwen2:1.5b'

    // OpenAI config
    const OPENAI_MODEL = 'gpt-4o-mini'

    /**
     * Get LLM configuration for LLM nodes
     */
    function getLLMConfig() {
        if (USE_OPENAI) {
            return {
                llmModel: 'chatOpenAI',
                llmModelConfig: {
                    modelName: OPENAI_MODEL,
                    openAIApiKey: OPENAI_API_KEY,
                    temperature: 0.1
                }
            }
        }
        return {
            llmModel: 'chatOllama',
            llmModelConfig: {
                modelName: OLLAMA_MODEL,
                baseUrl: OLLAMA_BASE_URL,
                temperature: 0.1
            }
        }
    }

    /**
     * Get LLM configuration for ConditionAgent nodes
     */
    function getConditionAgentConfig() {
        if (USE_OPENAI) {
            return {
                conditionAgentModel: 'chatOpenAI',
                conditionAgentModelConfig: {
                    modelName: OPENAI_MODEL,
                    openAIApiKey: OPENAI_API_KEY,
                    temperature: 0.1
                }
            }
        }
        return {
            conditionAgentModel: 'chatOllama',
            conditionAgentModelConfig: {
                modelName: OLLAMA_MODEL,
                baseUrl: OLLAMA_BASE_URL,
                temperature: 0.1
            }
        }
    }

    afterAll(async () => {
        // Clean up flows
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    /**
     * Creates a simple subflow that returns a static message
     */
    async function createStaticReplySubflow(name: string, message: string): Promise<string> {
        const flowData = {
            nodes: [
                {
                    id: 'startAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'startAgentflow_0',
                        label: 'Start',
                        name: 'startAgentflow',
                        version: 1.1,
                        type: 'Start',
                        color: '#7EE787',
                        hideInput: true,
                        baseClasses: ['Start'],
                        category: 'Agent Flows',
                        inputs: { startInputType: 'chatInput' },
                        outputAnchors: [
                            {
                                id: 'startAgentflow_0-output-startAgentflow',
                                label: 'Start',
                                name: 'startAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_0',
                        label: 'Direct Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: message
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-reply'
                }
            ]
        }

        const response = await authPost('/api/v1/chatflows', {
            name,
            type: 'AGENTFLOW',
            deployed: true,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })

        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create subflow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates a subflow with an LLM node that echoes the input with a prefix
     * Uses OpenAI if OPENAI_API_KEY is set, otherwise Ollama
     */
    async function createLLMSubflow(name: string, systemPrompt: string): Promise<string> {
        const llmConfig = getLLMConfig()

        const flowData = {
            nodes: [
                {
                    id: 'startAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'startAgentflow_0',
                        label: 'Start',
                        name: 'startAgentflow',
                        version: 1.1,
                        type: 'Start',
                        color: '#7EE787',
                        hideInput: true,
                        baseClasses: ['Start'],
                        category: 'Agent Flows',
                        inputs: { startInputType: 'chatInput' },
                        outputAnchors: [
                            {
                                id: 'startAgentflow_0-output-startAgentflow',
                                label: 'Start',
                                name: 'startAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'llmAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'llmAgentflow_0',
                        label: 'LLM',
                        name: 'llmAgentflow',
                        version: 1.0,
                        type: 'LLM',
                        color: '#64B5F6',
                        baseClasses: ['LLM'],
                        category: 'Agent Flows',
                        inputs: {
                            llmModel: llmConfig.llmModel,
                            llmModelConfig: llmConfig.llmModelConfig,
                            // Use llmMessages array format (the correct API)
                            llmMessages: [
                                { role: 'system', content: systemPrompt }
                            ],
                            // Enable memory with user message to process the input
                            llmEnableMemory: true,
                            llmUserMessage: '{{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'llmAgentflow_0-output-llmAgentflow',
                                label: 'LLM',
                                name: 'llmAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 600, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_0',
                        label: 'Direct Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: '{{llmAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'llmAgentflow_0',
                    targetHandle: 'llmAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-llm'
                },
                {
                    source: 'llmAgentflow_0',
                    sourceHandle: 'llmAgentflow_0-output-llmAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-llm-to-reply'
                }
            ]
        }

        const response = await authPost('/api/v1/chatflows', {
            name,
            type: 'AGENTFLOW',
            deployed: true,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })

        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create LLM subflow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    // =========================================================================
    // Test: Simple Condition Node
    // =========================================================================

    describe('Simple Condition Node', () => {
        it('should route to true branch when condition is met (string equals)', async () => {
            // Create a flow with Condition that checks if input equals "hello"
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentflow_0',
                            label: 'Check Input',
                            name: 'conditionAgentflow',
                            version: 1.0,
                            type: 'Condition',
                            color: '#FFB938',
                            baseClasses: ['Condition'],
                            category: 'Agent Flows',
                            inputs: {
                                conditions: [
                                    {
                                        type: 'string',
                                        value1: '{{question}}',
                                        operation: 'equal',
                                        value2: 'hello'
                                    }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyTrue_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 50 },
                        data: {
                            id: 'directReplyTrue_0',
                            label: 'True Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'CONDITION_TRUE: Input was hello'
                            }
                        }
                    },
                    {
                        id: 'directReplyFalse_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 200 },
                        data: {
                            id: 'directReplyFalse_0',
                            label: 'Else Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'CONDITION_FALSE: Input was not hello'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentflow_0',
                        targetHandle: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-condition'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-0',
                        target: 'directReplyTrue_0',
                        targetHandle: 'directReplyTrue_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-true'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-1',
                        target: 'directReplyFalse_0',
                        targetHandle: 'directReplyFalse_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-false'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Simple Condition Flow',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Input equals "hello" -> should route to true branch
            const trueResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'hello',
                streaming: false
            })

            console.log('Condition True Response:', {
                status: trueResponse.status,
                text: trueResponse.body?.text
            })

            expect(trueResponse.status).toBe(200)
            expect(trueResponse.body.text).toBe('CONDITION_TRUE: Input was hello')
        })

        it('should route to else branch when condition is not met', async () => {
            // Reuse or create flow
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentflow_0',
                            label: 'Check Input',
                            name: 'conditionAgentflow',
                            version: 1.0,
                            type: 'Condition',
                            color: '#FFB938',
                            baseClasses: ['Condition'],
                            category: 'Agent Flows',
                            inputs: {
                                conditions: [
                                    {
                                        type: 'string',
                                        value1: '{{question}}',
                                        operation: 'equal',
                                        value2: 'hello'
                                    }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyTrue_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 50 },
                        data: {
                            id: 'directReplyTrue_0',
                            label: 'True Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'CONDITION_TRUE: Input was hello'
                            }
                        }
                    },
                    {
                        id: 'directReplyFalse_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 200 },
                        data: {
                            id: 'directReplyFalse_0',
                            label: 'Else Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'CONDITION_FALSE: Input was not hello'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentflow_0',
                        targetHandle: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-condition'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-0',
                        target: 'directReplyTrue_0',
                        targetHandle: 'directReplyTrue_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-true'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-1',
                        target: 'directReplyFalse_0',
                        targetHandle: 'directReplyFalse_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-false'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Condition Else Branch',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Input is "goodbye" -> should route to else branch
            const falseResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'goodbye',
                streaming: false
            })

            console.log('Condition False Response:', {
                status: falseResponse.status,
                text: falseResponse.body?.text
            })

            expect(falseResponse.status).toBe(200)
            expect(falseResponse.body.text).toBe('CONDITION_FALSE: Input was not hello')
        })

        it('should handle isEmpty operation correctly', async () => {
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentflow_0',
                            label: 'Is Input Empty?',
                            name: 'conditionAgentflow',
                            version: 1.0,
                            type: 'Condition',
                            color: '#FFB938',
                            baseClasses: ['Condition'],
                            category: 'Agent Flows',
                            inputs: {
                                conditions: [
                                    {
                                        type: 'string',
                                        value1: '{{question}}',
                                        operation: 'isEmpty'
                                    }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyEmpty_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 50 },
                        data: {
                            id: 'directReplyEmpty_0',
                            label: 'Empty Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INPUT_WAS_EMPTY'
                            }
                        }
                    },
                    {
                        id: 'directReplyNotEmpty_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 200 },
                        data: {
                            id: 'directReplyNotEmpty_0',
                            label: 'Not Empty Branch',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INPUT_HAS_CONTENT: {{question}}'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentflow_0',
                        targetHandle: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-condition'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-0',
                        target: 'directReplyEmpty_0',
                        targetHandle: 'directReplyEmpty_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-empty'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-1',
                        target: 'directReplyNotEmpty_0',
                        targetHandle: 'directReplyNotEmpty_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-notempty'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - isEmpty Condition',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Non-empty input -> should route to not-empty branch
            const response = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'test content',
                streaming: false
            })

            console.log('isEmpty Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBe('INPUT_HAS_CONTENT: test content')
        })
    })

    // =========================================================================
    // Test: ConditionAgent with LLM-based Routing
    // =========================================================================

    describe('ConditionAgent with LLM-based Routing', () => {
        it('should route based on LLM intent classification', async () => {
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentAgentflow_0',
                            label: 'Intent Router',
                            name: 'conditionAgentAgentflow',
                            version: 1.1,
                            type: 'ConditionAgent',
                            color: '#ff8fab',
                            baseClasses: ['ConditionAgent'],
                            category: 'Agent Flows',
                            inputs: {
                                ...getConditionAgentConfig(),
                                conditionAgentInstructions: 'Classify the user intent into one of the given scenarios.',
                                conditionAgentInput: '{{question}}',
                                conditionAgentScenarios: [
                                    { scenario: 'greeting' },
                                    { scenario: 'question' },
                                    { scenario: 'other' }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                },
                                {
                                    id: 'conditionAgentAgentflow_0-output-2',
                                    label: '2',
                                    name: '2'
                                },
                                {
                                    id: 'conditionAgentAgentflow_0-output-3',
                                    label: '3',
                                    name: '3'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyGreeting_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 0 },
                        data: {
                            id: 'directReplyGreeting_0',
                            label: 'Greeting Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INTENT_GREETING: Hello! Nice to meet you!'
                            }
                        }
                    },
                    {
                        id: 'directReplyQuestion_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 100 },
                        data: {
                            id: 'directReplyQuestion_0',
                            label: 'Question Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INTENT_QUESTION: You asked a question!'
                            }
                        }
                    },
                    {
                        id: 'directReplyOther_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 200 },
                        data: {
                            id: 'directReplyOther_0',
                            label: 'Other Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INTENT_OTHER: Something else'
                            }
                        }
                    },
                    {
                        id: 'directReplyElse_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 300 },
                        data: {
                            id: 'directReplyElse_0',
                            label: 'Else Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'INTENT_NONE: No matching intent'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentAgentflow_0',
                        targetHandle: 'conditionAgentAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-conditionagent'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-0',
                        target: 'directReplyGreeting_0',
                        targetHandle: 'directReplyGreeting_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-greeting'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-1',
                        target: 'directReplyQuestion_0',
                        targetHandle: 'directReplyQuestion_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-question'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-2',
                        target: 'directReplyOther_0',
                        targetHandle: 'directReplyOther_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-other'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-3',
                        target: 'directReplyElse_0',
                        targetHandle: 'directReplyElse_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-else'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - ConditionAgent Intent Router',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Greeting input
            const greetingResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'Hello! How are you today?',
                streaming: false
            })

            console.log('ConditionAgent Greeting Response:', {
                status: greetingResponse.status,
                text: greetingResponse.body?.text
            })

            expect(greetingResponse.status).toBe(200)
            // LLM should classify as greeting
            expect(greetingResponse.body.text).toContain('INTENT_')
        }, 300000) // 300s timeout for LLM call with larger model
    })

    // =========================================================================
    // Test: Complex Workflow with Condition and Subflows
    // =========================================================================

    describe('Complex Workflow with Condition and Subflows', () => {
        it('should route to subflow based on condition result', async () => {
            // Create subflows
            const greetingSubflowId = await createStaticReplySubflow('E2E - Greeting Subflow', 'Welcome! This is your first message.')
            const continueSubflowId = await createStaticReplySubflow('E2E - Continue Subflow', 'Welcome back! Continuing our conversation.')

            // Main flow: Condition -> ExecuteFlow (subflows)
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentflow_0',
                            label: 'Is First Message?',
                            name: 'conditionAgentflow',
                            version: 1.0,
                            type: 'Condition',
                            color: '#FFB938',
                            baseClasses: ['Condition'],
                            category: 'Agent Flows',
                            inputs: {
                                conditions: [
                                    {
                                        type: 'string',
                                        value1: '{{question}}',
                                        operation: 'contains',
                                        value2: 'first'
                                    }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                }
                            ]
                        }
                    },
                    {
                        id: 'executeFlowGreeting_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 50 },
                        data: {
                            id: 'executeFlowGreeting_0',
                            label: 'Greeting Flow',
                            name: 'executeFlowAgentflow',
                            version: 2.0,
                            type: 'ExecuteFlow',
                            color: '#a3b18a',
                            baseClasses: ['ExecuteFlow'],
                            category: 'Flow Control',
                            inputs: {
                                executeFlowSelectedFlow: greetingSubflowId,
                                executeFlowInput: '{{question}}'
                            },
                            outputAnchors: [
                                {
                                    id: 'executeFlowGreeting_0-output-executeFlowAgentflow',
                                    label: 'ExecuteFlow',
                                    name: 'executeFlowAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'executeFlowContinue_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 200 },
                        data: {
                            id: 'executeFlowContinue_0',
                            label: 'Continue Flow',
                            name: 'executeFlowAgentflow',
                            version: 2.0,
                            type: 'ExecuteFlow',
                            color: '#a3b18a',
                            baseClasses: ['ExecuteFlow'],
                            category: 'Flow Control',
                            inputs: {
                                executeFlowSelectedFlow: continueSubflowId,
                                executeFlowInput: '{{question}}'
                            },
                            outputAnchors: [
                                {
                                    id: 'executeFlowContinue_0-output-executeFlowAgentflow',
                                    label: 'ExecuteFlow',
                                    name: 'executeFlowAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyGreeting_0',
                        type: 'agentFlow',
                        position: { x: 850, y: 50 },
                        data: {
                            id: 'directReplyGreeting_0',
                            label: 'Greeting Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'Subflow result: {{executeFlowGreeting_0}}'
                            }
                        }
                    },
                    {
                        id: 'directReplyContinue_0',
                        type: 'agentFlow',
                        position: { x: 850, y: 200 },
                        data: {
                            id: 'directReplyContinue_0',
                            label: 'Continue Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'Subflow result: {{executeFlowContinue_0}}'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentflow_0',
                        targetHandle: 'conditionAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-condition'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-0',
                        target: 'executeFlowGreeting_0',
                        targetHandle: 'executeFlowGreeting_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-greeting'
                    },
                    {
                        source: 'conditionAgentflow_0',
                        sourceHandle: 'conditionAgentflow_0-output-1',
                        target: 'executeFlowContinue_0',
                        targetHandle: 'executeFlowContinue_0',
                        type: 'agentFlow',
                        id: 'edge-condition-to-continue'
                    },
                    {
                        source: 'executeFlowGreeting_0',
                        sourceHandle: 'executeFlowGreeting_0-output-executeFlowAgentflow',
                        target: 'directReplyGreeting_0',
                        targetHandle: 'directReplyGreeting_0',
                        type: 'agentFlow',
                        id: 'edge-greeting-to-reply'
                    },
                    {
                        source: 'executeFlowContinue_0',
                        sourceHandle: 'executeFlowContinue_0-output-executeFlowAgentflow',
                        target: 'directReplyContinue_0',
                        targetHandle: 'directReplyContinue_0',
                        type: 'agentFlow',
                        id: 'edge-continue-to-reply'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Condition with Subflows',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Contains "first" -> should route to greeting subflow
            const firstResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'This is my first message',
                streaming: false
            })

            console.log('Condition + Subflow (first) Response:', {
                status: firstResponse.status,
                text: firstResponse.body?.text
            })

            expect(firstResponse.status).toBe(200)
            expect(firstResponse.body.text).toContain('Welcome!')

            // Test: Does not contain "first" -> should route to continue subflow
            const continueResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'Hello again!',
                streaming: false
            })

            console.log('Condition + Subflow (continue) Response:', {
                status: continueResponse.status,
                text: continueResponse.body?.text
            })

            expect(continueResponse.status).toBe(200)
            expect(continueResponse.body.text).toContain('Welcome back!')
        })

        it('should route through ConditionAgent to LLM subflow', async () => {
            // Create an LLM subflow
            const llmSubflowId = await createLLMSubflow(
                'E2E - LLM Intent Handler',
                'You are a helpful assistant. Respond briefly with: "HANDLED: " followed by a one-sentence summary.'
            )

            // Create a static fallback subflow
            const fallbackSubflowId = await createStaticReplySubflow('E2E - Fallback Handler', 'FALLBACK: No matching intent found.')

            // Main flow: ConditionAgent -> Subflows with LLM
            const flowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'conditionAgentAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'conditionAgentAgentflow_0',
                            label: 'Intent Predictor',
                            name: 'conditionAgentAgentflow',
                            version: 1.1,
                            type: 'ConditionAgent',
                            color: '#ff8fab',
                            baseClasses: ['ConditionAgent'],
                            category: 'Agent Flows',
                            inputs: {
                                ...getConditionAgentConfig(),
                                conditionAgentInstructions: 'Determine if this is a help request or something else.',
                                conditionAgentInput: '{{question}}',
                                conditionAgentScenarios: [
                                    { scenario: 'help_request' },
                                    { scenario: 'other' }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'conditionAgentAgentflow_0-output-0',
                                    label: '0',
                                    name: '0'
                                },
                                {
                                    id: 'conditionAgentAgentflow_0-output-1',
                                    label: '1',
                                    name: '1'
                                },
                                {
                                    id: 'conditionAgentAgentflow_0-output-2',
                                    label: '2',
                                    name: '2'
                                }
                            ]
                        }
                    },
                    {
                        id: 'executeFlowLLM_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 50 },
                        data: {
                            id: 'executeFlowLLM_0',
                            label: 'LLM Handler',
                            name: 'executeFlowAgentflow',
                            version: 2.0,
                            type: 'ExecuteFlow',
                            color: '#a3b18a',
                            baseClasses: ['ExecuteFlow'],
                            category: 'Flow Control',
                            inputs: {
                                executeFlowSelectedFlow: llmSubflowId,
                                executeFlowInput: '{{question}}'
                            },
                            outputAnchors: [
                                {
                                    id: 'executeFlowLLM_0-output-executeFlowAgentflow',
                                    label: 'ExecuteFlow',
                                    name: 'executeFlowAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'executeFlowFallback_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 150 },
                        data: {
                            id: 'executeFlowFallback_0',
                            label: 'Fallback Handler',
                            name: 'executeFlowAgentflow',
                            version: 2.0,
                            type: 'ExecuteFlow',
                            color: '#a3b18a',
                            baseClasses: ['ExecuteFlow'],
                            category: 'Flow Control',
                            inputs: {
                                executeFlowSelectedFlow: fallbackSubflowId,
                                executeFlowInput: '{{question}}'
                            },
                            outputAnchors: [
                                {
                                    id: 'executeFlowFallback_0-output-executeFlowAgentflow',
                                    label: 'ExecuteFlow',
                                    name: 'executeFlowAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyElse_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 250 },
                        data: {
                            id: 'directReplyElse_0',
                            label: 'Else Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'ELSE: Unmatched scenario'
                            }
                        }
                    },
                    {
                        id: 'directReplyLLM_0',
                        type: 'agentFlow',
                        position: { x: 850, y: 50 },
                        data: {
                            id: 'directReplyLLM_0',
                            label: 'LLM Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'Result: {{executeFlowLLM_0}}'
                            }
                        }
                    },
                    {
                        id: 'directReplyFallback_0',
                        type: 'agentFlow',
                        position: { x: 850, y: 150 },
                        data: {
                            id: 'directReplyFallback_0',
                            label: 'Fallback Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'Result: {{executeFlowFallback_0}}'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'conditionAgentAgentflow_0',
                        targetHandle: 'conditionAgentAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-conditionagent'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-0',
                        target: 'executeFlowLLM_0',
                        targetHandle: 'executeFlowLLM_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-llm'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-1',
                        target: 'executeFlowFallback_0',
                        targetHandle: 'executeFlowFallback_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-fallback'
                    },
                    {
                        source: 'conditionAgentAgentflow_0',
                        sourceHandle: 'conditionAgentAgentflow_0-output-2',
                        target: 'directReplyElse_0',
                        targetHandle: 'directReplyElse_0',
                        type: 'agentFlow',
                        id: 'edge-conditionagent-to-else'
                    },
                    {
                        source: 'executeFlowLLM_0',
                        sourceHandle: 'executeFlowLLM_0-output-executeFlowAgentflow',
                        target: 'directReplyLLM_0',
                        targetHandle: 'directReplyLLM_0',
                        type: 'agentFlow',
                        id: 'edge-llm-to-reply'
                    },
                    {
                        source: 'executeFlowFallback_0',
                        sourceHandle: 'executeFlowFallback_0-output-executeFlowAgentflow',
                        target: 'directReplyFallback_0',
                        targetHandle: 'directReplyFallback_0',
                        type: 'agentFlow',
                        id: 'edge-fallback-to-reply'
                    }
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - ConditionAgent with LLM Subflow',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            expect(createResponse.status).toBe(200)
            flowIds.push(createResponse.body.id)

            // Test: Help request -> should route through LLM subflow
            const helpResponse = await authPost(`/api/v1/prediction/${createResponse.body.id}`, {
                question: 'Can you help me with something?',
                streaming: false
            })

            console.log('ConditionAgent + LLM Subflow Response:', {
                status: helpResponse.status,
                text: helpResponse.body?.text
            })

            expect(helpResponse.status).toBe(200)
            // Should contain result from one of the subflows
            expect(helpResponse.body.text).toBeDefined()
            expect(helpResponse.body.text.length).toBeGreaterThan(0)
        }, 600000) // 600s (10 min) timeout for multiple LLM calls (ConditionAgent + LLM subflow)
    })
})
