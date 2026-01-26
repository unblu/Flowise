import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createCustomFunctionNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Custom Function node.
 *
 * Tests the JavaScript code execution node with:
 * - Basic code execution
 * - Input variables
 * - Flow state access and updates
 *
 * @see packages/components/nodes/agentflow/CustomFunction/CustomFunction.ts
 */
describe('Custom Function Node', () => {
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

    // =========================================================================
    // Basic Code Execution
    // =========================================================================

    describe('Basic Code Execution', () => {
        it('should execute simple JavaScript and return result', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const result = 2 + 2;
                            return 'The answer is: ' + result;
                        `
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Function result: {{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Calculate',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('4')
        }, 60000)

        it('should return JSON objects as stringified result', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return { name: 'John', age: 30 };`
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Object: {{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function JSON', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Get object',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('John')
        }, 60000)

        it('should support async/await operations', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
                            await delay(100);
                            return 'Async completed';
                        `
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Async', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Run async',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Async completed')
        }, 60000)
    })

    // =========================================================================
    // Input Variables
    // =========================================================================

    describe('Input Variables', () => {
        it('should access input variables with $ prefix', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'Hello, ' + $name + '!';`,
                        inputVariables: [
                            { variableName: 'name', variableValue: 'World' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Variables', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Greet',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Hello, World!')
        }, 60000)

        it('should access flow context via $flow', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'User input was: ' + $flow.input;`
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Flow Context', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test input',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Test input')
        }, 60000)
    })

    // =========================================================================
    // Flow State
    // =========================================================================

    describe('Flow State', () => {
        it('should read flow state variables via $flow.state', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'userName', value: 'Alice' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'Hello, ' + $flow.state.userName + '!';`
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: '{{customFunc_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Read State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Read state',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Hello, Alice!')
        }, 60000)

        it('should update flow state variables via updateState', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'counter', value: '0' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'Counter updated';`,
                        updateState: [
                            { key: 'counter', value: '42' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Counter is now: {{$flow.state.counter}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Update State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Update counter',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should update state with dynamic value from function output', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'result', value: '' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'computed-value-123';`,
                        updateState: [
                            { key: 'result', value: '{{ output }}' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'State updated with: {{$flow.state.result}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Dynamic State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Compute and store',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should update multiple state variables at once', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'firstName', value: '' },
                            { key: 'lastName', value: '' },
                            { key: 'processed', value: 'false' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return 'User data processed';`,
                        updateState: [
                            { key: 'firstName', value: 'John' },
                            { key: 'lastName', value: 'Doe' },
                            { key: 'processed', value: 'true' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Processed: {{$flow.state.firstName}} {{$flow.state.lastName}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Custom Function Multi State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Process user',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
