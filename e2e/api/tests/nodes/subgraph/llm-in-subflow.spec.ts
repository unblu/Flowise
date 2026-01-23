import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for LLM nodes in subflows (ExecuteFlow nodes).
 *
 * This test suite verifies that LLM nodes work correctly when executed
 * inside a subflow that is called via an ExecuteFlow node from a parent flow.
 *
 * Issue: LLM nodes in subflows after an orchestrator flow fail with
 * "Error in LLM node: Request failed with status code 400"
 *
 * The 400 error typically indicates that the LLM API request is malformed,
 * which can happen when:
 * - Runtime options (componentNodes, appDataSource, workspaceId) are missing
 * - The LLM node doesn't receive proper context in the subflow
 *
 * Uses Ollama with a small model (qwen2:0.5b) for real LLM testing.
 * Ollama is started in global-setup.ts and stopped in global-teardown.ts.
 *
 * @see packages/components/nodes/agentflow/LLM/LLM.ts
 * @see packages/server/src/utils/langgraph/nodes/nodeFactory.ts
 * @see packages/server/src/utils/langgraph/subgraph/subgraphBuilder.ts
 */
describe('LLM Node in Subflow', () => {
    const flowIds: string[] = []

    // Ollama config - matches values from e2e/infrastructure/src/config.ts
    // These are hardcoded here to avoid importing from e2e-infrastructure
    // which would pull in testcontainers ESM modules that Jest can't parse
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
     * Creates a simple subflow with Start -> LLM (Ollama) -> DirectReply
     */
    async function createSubflowWithLLM(name: string): Promise<string> {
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
                            llmModel: 'chatOllama',
                            llmModelConfig: {
                                baseUrl: ollamaConfig.baseUrl,
                                modelName: ollamaConfig.model,
                                temperature: 0.1
                            },
                            llmMessages: [
                                {
                                    role: 'system',
                                    content: 'You are a helpful assistant. Respond with exactly one word.'
                                }
                            ],
                            llmEnableMemory: false,
                            llmReturnResponseAs: 'userMessage'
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
                            directReplyMessage: 'LLM Response: {{llmAgentflow_0}}'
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
     * This simulates the "orchestrator" pattern mentioned in the issue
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
    // Direct LLM Execution Tests (Baseline)
    // =========================================================================

    describe('Direct LLM Execution (Baseline)', () => {
        it('should execute LLM node directly in a simple flow', async () => {
            const flowId = await createSubflowWithLLM('E2E - Direct LLM Flow')

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            console.log('Direct LLM Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text.length).toBeGreaterThan(0)
        }, 60000) // 60 second timeout for LLM call
    })

    // =========================================================================
    // LLM in Subflow Tests (The Bug)
    // =========================================================================

    describe('LLM in Subflow via ExecuteFlow', () => {
        it('should execute LLM node in a subflow called via ExecuteFlow', async () => {
            const subflowId = await createSubflowWithLLM('E2E - LLM Subflow')
            const parentId = await createParentFlowWithExecuteFlow('E2E - Parent with LLM Subflow', subflowId)

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Say hello from subflow',
                streaming: false
            })

            console.log('LLM Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            // This is the key test - if the bug is present, we get a 400/500 error
            // If fixed, we should get a successful response
            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Parent received:')
            // Verify that the template variable was actually resolved
            // If it wasn't resolved, we'd see the literal {{executeFlowAgentflow_0}}
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 60000)

        it('should execute LLM node in subflow after orchestrator-style parent node', async () => {
            // This test reproduces the exact scenario from the bug report:
            // Orchestrator flow -> Subflow with LLM
            const subflowId = await createSubflowWithLLM('E2E - LLM Subflow for Orchestrator')
            const parentId = await createOrchestratorStyleParentFlow('E2E - Orchestrator with LLM Subflow', subflowId)

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Process this request',
                streaming: false
            })

            console.log('Orchestrator LLM Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            // This test should fail if the bug is present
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

    describe('LLM in Nested Subflow', () => {
        it('should execute LLM node in a doubly-nested subflow', async () => {
            // Create: Parent -> Subflow1 (ExecuteFlow) -> Subflow2 (with LLM)
            const innerSubflowId = await createSubflowWithLLM('E2E - Inner LLM Subflow')
            const middleSubflowId = await createParentFlowWithExecuteFlow('E2E - Middle Subflow', innerSubflowId)
            const outerParentId = await createParentFlowWithExecuteFlow('E2E - Outer Parent', middleSubflowId)

            const response = await authPost(`/api/v1/prediction/${outerParentId}`, {
                question: 'Nested hello',
                streaming: false
            })

            console.log('Nested LLM Subflow Response:', {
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
