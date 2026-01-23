import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for Agent nodes in subflows (ExecuteFlow nodes).
 *
 * This test suite verifies that Agent nodes work correctly when executed
 * inside a subflow that is called via an ExecuteFlow node from a parent flow.
 *
 * Agent nodes are more complex than LLM nodes - they support tool calling
 * and multi-step reasoning. This tests that the agent infrastructure
 * works correctly in nested subgraph contexts.
 *
 * Uses Ollama with a small model (qwen2:0.5b) for real agent testing.
 * Ollama is started in global-setup.ts and stopped in global-teardown.ts.
 *
 * @see packages/components/nodes/agentflow/Agent/Agent.ts
 * @see packages/server/src/utils/langgraph/nodes/nodeFactory.ts
 * @see packages/server/src/utils/langgraph/subgraph/subgraphBuilder.ts
 */
describe('Agent Node in Subflow', () => {
    const flowIds: string[] = []

    // Ollama config - matches values from e2e/infrastructure/src/config.ts
    const OLLAMA_PORT = 11434
    const OLLAMA_BASE_URL = `http://localhost:${OLLAMA_PORT}`
    const OLLAMA_MODEL = 'qwen2:0.5b'

    /**
     * Helper to get Ollama config values
     */
    function getOllamaConfig() {
        return {
            baseUrl: OLLAMA_BASE_URL,
            model: OLLAMA_MODEL,
            port: OLLAMA_PORT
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
     * Creates a simple subflow with Start -> Agent (Ollama) -> DirectReply
     * The Agent node is configured without tools for simplicity
     */
    async function createSubflowWithAgent(name: string): Promise<string> {
        const ollamaConfig = getOllamaConfig()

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
                    id: 'agentAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'agentAgentflow_0',
                        label: 'Agent',
                        name: 'agentAgentflow',
                        version: 2.2,
                        type: 'Agent',
                        color: '#4DD0E1',
                        baseClasses: ['Agent'],
                        category: 'Agent Flows',
                        inputs: {
                            agentModel: 'chatOllama',
                            agentModelConfig: {
                                baseUrl: ollamaConfig.baseUrl,
                                modelName: ollamaConfig.model,
                                temperature: 0.1
                            },
                            agentMessages: [
                                {
                                    role: 'system',
                                    content: 'You are a helpful assistant. Respond with exactly one word.'
                                }
                            ],
                            agentTools: [], // Empty tools array - Agent without tools
                            agentEnableMemory: false,
                            agentMaxIterations: 3,
                            agentReturnResponseAs: 'userMessage'
                        },
                        outputAnchors: [
                            {
                                id: 'agentAgentflow_0-output-agentAgentflow',
                                label: 'Agent',
                                name: 'agentAgentflow'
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
                            directReplyMessage: 'Agent Response: {{agentAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'agentAgentflow_0',
                    targetHandle: 'agentAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-agent'
                },
                {
                    source: 'agentAgentflow_0',
                    sourceHandle: 'agentAgentflow_0-output-agentAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-agent-to-reply'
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
     * Creates a parent flow that calls a subflow via ExecuteFlow
     */
    async function createParentFlowWithExecuteFlow(name: string, subflowId: string): Promise<string> {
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
                    id: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'executeFlowAgentflow_0',
                        label: 'Execute Subflow',
                        name: 'executeFlowAgentflow',
                        version: 2.0,
                        type: 'ExecuteFlow',
                        color: '#a3b18a',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Flow Control',
                        inputs: {
                            executeFlowSelectedFlow: subflowId,
                            executeFlowInput: '{{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                                label: 'ExecuteFlow',
                                name: 'executeFlowAgentflow'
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
                            directReplyMessage: 'Parent received: {{executeFlowAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'executeFlowAgentflow_0',
                    targetHandle: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-executeflow'
                },
                {
                    source: 'executeFlowAgentflow_0',
                    sourceHandle: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-executeflow-to-reply'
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
            throw new Error(`Failed to create parent flow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates a parent flow with an intermediate DirectReply before ExecuteFlow
     * This simulates the "orchestrator" pattern
     */
    async function createOrchestratorStyleParentFlow(name: string, subflowId: string): Promise<string> {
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
                    id: 'directReplyAgentflow_orchestrator',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_orchestrator',
                        label: 'Orchestrator Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: 'Processing your request: {{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'directReplyAgentflow_orchestrator-output-directReplyAgentflow',
                                label: 'DirectReply',
                                name: 'directReplyAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 600, y: 100 },
                    data: {
                        id: 'executeFlowAgentflow_0',
                        label: 'Execute Subflow',
                        name: 'executeFlowAgentflow',
                        version: 2.0,
                        type: 'ExecuteFlow',
                        color: '#a3b18a',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Flow Control',
                        inputs: {
                            executeFlowSelectedFlow: subflowId,
                            executeFlowInput: '{{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                                label: 'ExecuteFlow',
                                name: 'executeFlowAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'directReplyAgentflow_final',
                    type: 'agentFlow',
                    position: { x: 850, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_final',
                        label: 'Final Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: 'Final result: {{executeFlowAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'directReplyAgentflow_orchestrator',
                    targetHandle: 'directReplyAgentflow_orchestrator',
                    type: 'agentFlow',
                    id: 'edge-start-to-orchestrator'
                },
                {
                    source: 'directReplyAgentflow_orchestrator',
                    sourceHandle: 'directReplyAgentflow_orchestrator-output-directReplyAgentflow',
                    target: 'executeFlowAgentflow_0',
                    targetHandle: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-orchestrator-to-executeflow'
                },
                {
                    source: 'executeFlowAgentflow_0',
                    sourceHandle: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                    target: 'directReplyAgentflow_final',
                    targetHandle: 'directReplyAgentflow_final',
                    type: 'agentFlow',
                    id: 'edge-executeflow-to-final'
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
            throw new Error(`Failed to create orchestrator-style flow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    // =========================================================================
    // Direct Agent Execution Tests (Baseline)
    // =========================================================================

    describe('Direct Agent Execution (Baseline)', () => {
        it('should execute Agent node directly in a simple flow', async () => {
            const flowId = await createSubflowWithAgent('E2E - Direct Agent Flow')

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            console.log('Direct Agent Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text.length).toBeGreaterThan(0)
        }, 60000) // 60 second timeout for Agent call
    })

    // =========================================================================
    // Agent in Subflow Tests
    // =========================================================================

    describe('Agent in Subflow via ExecuteFlow', () => {
        it('should execute Agent node in a subflow called via ExecuteFlow', async () => {
            const subflowId = await createSubflowWithAgent('E2E - Agent Subflow')
            const parentId = await createParentFlowWithExecuteFlow('E2E - Parent with Agent Subflow', subflowId)

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Say hello from subflow',
                streaming: false
            })

            console.log('Agent Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            // Verify successful execution
            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Parent received:')
            // Verify that the template variable was actually resolved
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 60000)

        it('should execute Agent node in subflow after orchestrator-style parent node', async () => {
            // This test reproduces the orchestrator pattern:
            // Orchestrator flow -> Subflow with Agent
            const subflowId = await createSubflowWithAgent('E2E - Agent Subflow for Orchestrator')
            const parentId = await createOrchestratorStyleParentFlow('E2E - Orchestrator with Agent Subflow', subflowId)

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Process this request',
                streaming: false
            })

            console.log('Orchestrator Agent Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Final result:')
            // Verify that the template variable was actually resolved
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 60000)
    })

    // =========================================================================
    // Nested Subflow Tests (Deep nesting)
    // =========================================================================

    describe('Agent in Nested Subflow', () => {
        it('should execute Agent node in a doubly-nested subflow', async () => {
            // Create: Parent -> Subflow1 (ExecuteFlow) -> Subflow2 (with Agent)
            const innerSubflowId = await createSubflowWithAgent('E2E - Inner Agent Subflow')
            const middleSubflowId = await createParentFlowWithExecuteFlow('E2E - Middle Subflow', innerSubflowId)
            const outerParentId = await createParentFlowWithExecuteFlow('E2E - Outer Parent', middleSubflowId)

            const response = await authPost(`/api/v1/prediction/${outerParentId}`, {
                question: 'Nested hello',
                streaming: false
            })

            console.log('Nested Agent Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            // Verify that the template variables were resolved at all nesting levels
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 90000) // 90 seconds for nested calls
    })
})
