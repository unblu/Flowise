import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createIterationNode,
    createCustomFunctionNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Iteration node.
 *
 * Tests the Iteration node that processes arrays by executing
 * child nodes for each element in the array.
 *
 * @see packages/components/nodes/agentflow/Iteration/Iteration.ts
 */
describe('Iteration Node', () => {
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
    // Basic Iteration
    // =========================================================================

    describe('Basic Iteration', () => {
        it('should iterate over a static array', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createIterationNode('iteration_0', { x: 350, y: 100 }, {
                        iterationInput: '["apple", "banana", "cherry"]'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Processed items via iteration'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'iteration_0', 'edge-1'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Iterate',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should iterate over array from flow state', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'items', value: '["item1", "item2", "item3"]' }
                        ]
                    }),
                    createIterationNode('iteration_0', { x: 350, y: 100 }, {
                        iterationInput: '{{$flow.state.items}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Processed state items'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'iteration_0', 'edge-1'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration State Array', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Iterate state',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Iteration with Processing
    // =========================================================================

    describe('Iteration with Processing', () => {
        it('should process each item with a custom function', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'results', value: '' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `return JSON.stringify([1, 2, 3, 4, 5]);`
                    }),
                    createIterationNode('iteration_0', { x: 600, y: 100 }, {
                        iterationInput: '{{customFunc_0}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 850, y: 100 }, {
                        text: 'Processed {{customFunc_0}} items'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'iteration_0', 'edge-2'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-3')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration with CustomFunc', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Process items',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Empty Array Handling
    // =========================================================================

    describe('Empty Array Handling', () => {
        it('should handle empty array gracefully', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createIterationNode('iteration_0', { x: 350, y: 100 }, {
                        iterationInput: '[]'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Iteration completed (empty array)'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'iteration_0', 'edge-1'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration Empty', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Empty iterate',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Flow State Integration
    // =========================================================================

    describe('Flow State Integration', () => {
        it('should work with overrideConfig.startState for iteration input', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'itemsToProcess', value: '["default1", "default2"]' }
                        ]
                    }),
                    createIterationNode('iteration_0', { x: 350, y: 100 }, {
                        iterationInput: '{{$flow.state.itemsToProcess}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Processed overridden items'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'iteration_0', 'edge-1'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration Override State', flowData))

            // Override the items to process
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Iterate overridden',
                streaming: false,
                overrideConfig: {
                    startState: {
                        itemsToProcess: '["custom1", "custom2", "custom3", "custom4"]'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should use Unblu state variables with iteration', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'conversation_locale', value: 'en' },
                            { key: 'supportedLocales', value: '["en", "de", "fr"]' }
                        ]
                    }),
                    createIterationNode('iteration_0', { x: 350, y: 100 }, {
                        iterationInput: '{{$flow.state.supportedLocales}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Current locale: {{$flow.state.conversation_locale}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'iteration_0', 'edge-1'),
                    createEdge('iteration_0', 'iteration_0-output-iterationAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Iteration Unblu State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Check locales',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_locale: 'de-CH'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
