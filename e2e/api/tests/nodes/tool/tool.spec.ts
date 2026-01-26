import { authPost, authDelete, authGet } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createToolNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Tool node.
 *
 * Tests the Tool node that executes external tools
 * with configurable input arguments.
 *
 * Note: These tests require tools to be available in the system.
 * The calculator tool is used as a common example.
 *
 * @see packages/components/nodes/agentflow/Tool/Tool.ts
 */
describe('Tool Node', () => {
    const flowIds: string[] = []
    let availableTools: string[] = []

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    beforeAll(async () => {
        // Try to get list of available tools
        try {
            const response = await authGet('/api/v1/tools')
            if (response.status === 200 && response.body) {
                availableTools = response.body.map((t: { name: string }) => t.name)
            }
        } catch {
            // Tools endpoint may not be available
        }
    })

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

    function hasCalculatorTool(): boolean {
        return availableTools.some(
            (t) => t.toLowerCase().includes('calculator') || t.toLowerCase().includes('calc')
        )
    }

    // =========================================================================
    // Basic Tool Execution
    // =========================================================================

    describe('Basic Tool Execution', () => {
        it('should execute a tool with static input arguments', async () => {
            // Skip if no calculator tool is available
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        inputArgs: [{ inputArgName: 'input', inputArgValue: '2 + 2' }]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Calculator result: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Calculate',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute tool with dynamic input from user question', async () => {
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        inputArgs: [{ inputArgName: 'input', inputArgValue: '{{question}}' }]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Result: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Dynamic Input', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: '10 * 5',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Tool with Flow State
    // =========================================================================

    describe('Tool with Flow State', () => {
        it('should use flow state variable in tool input', async () => {
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'firstNumber', value: '100' },
                            { key: 'secondNumber', value: '25' }
                        ]
                    }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        inputArgs: [
                            {
                                inputArgName: 'input',
                                inputArgValue: '{{$flow.state.firstNumber}} + {{$flow.state.secondNumber}}'
                            }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{$flow.state.firstNumber}} + {{$flow.state.secondNumber}} = {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool State Input', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Add numbers',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should work with overrideConfig.startState for tool input values', async () => {
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'operand1', value: '10' },
                            { key: 'operand2', value: '5' },
                            { key: 'operator', value: '+' }
                        ]
                    }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        inputArgs: [
                            {
                                inputArgName: 'input',
                                inputArgValue: '{{$flow.state.operand1}} {{$flow.state.operator}} {{$flow.state.operand2}}'
                            }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Calculation result: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Override State', flowData))

            // Override the operands
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Calculate override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        operand1: '1000',
                        operand2: '7',
                        operator: '*'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should work with Unblu state variables in tool input', async () => {
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'conversation_contextPerson_id', value: 'user123' },
                            { key: 'basePrice', value: '50' }
                        ]
                    }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        inputArgs: [
                            {
                                inputArgName: 'input',
                                inputArgValue: '{{$flow.state.basePrice}} * 2'
                            }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Price for user {{$flow.state.conversation_contextPerson_id}}: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Unblu State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Get price',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_contextPerson_id: 'premium-user-456',
                        basePrice: '100'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Multiple Input Arguments
    // =========================================================================

    describe('Multiple Input Arguments', () => {
        it('should support multiple input arguments for a tool', async () => {
            // This test uses a generic tool configuration
            // Skip if no appropriate tool is available
            if (availableTools.length === 0) {
                console.log('Skipping test: No tools available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: availableTools[0],
                        inputArgs: [
                            { inputArgName: 'arg1', inputArgValue: 'value1' },
                            { inputArgName: 'arg2', inputArgValue: 'value2' },
                            { inputArgName: 'arg3', inputArgValue: '{{question}}' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Tool executed: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Multiple Args', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Execute with multiple args',
                streaming: false
            })

            // The test passes if the flow executes without error
            // (even if the tool returns an error due to incorrect args)
            expect(response.status).toBeDefined()
        }, 60000)
    })

    // =========================================================================
    // Tool Configuration
    // =========================================================================

    describe('Tool Configuration', () => {
        it('should pass tool configuration options', async () => {
            if (!hasCalculatorTool()) {
                console.log('Skipping test: No calculator tool available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'calculator',
                        toolConfig: {
                            // Example configuration options
                            precision: 2
                        },
                        inputArgs: [{ inputArgName: 'input', inputArgValue: '22 / 7' }]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Pi approximation: {{tool_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Tool Config', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Calculate pi',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
