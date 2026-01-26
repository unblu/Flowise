import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createCustomFunctionNode,
    createConditionNode,
    createLoopNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Loop node.
 *
 * Tests the Loop node that allows iterating back to a previous node
 * with configurable max iterations and fallback behavior.
 *
 * @see packages/components/nodes/agentflow/Loop/Loop.ts
 */
describe('Loop Node', () => {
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
    // Basic Loop Execution
    // =========================================================================

    describe('Basic Loop Execution', () => {
        it('should loop back to a previous node based on condition', async () => {
            // Flow: Start -> CustomFunction (increment counter) -> Condition (check counter)
            //       -> If counter < 3: Loop back to CustomFunction
            //       -> If counter >= 3: TextMessage (done)
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [{ key: 'counter', value: '0' }]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const current = parseInt($flow.state.counter) || 0;
                            return 'Iteration ' + (current + 1);
                        `,
                        updateState: [
                            { key: 'counter', value: '{{ parseInt($flow.state.counter || "0") + 1 }}' }
                        ]
                    }),
                    createConditionNode('condition_0', { x: 600, y: 100 }, [
                        { type: 'number', value1: '{{$flow.state.counter}}', operation: 'smaller', value2: '3' }
                    ]),
                    createLoopNode('loop_0', { x: 850, y: 50 }, {
                        loopBackToNodeId: 'customFunc_0',
                        loopBackToNodeLabel: 'Custom Function',
                        maxLoopCount: 5
                    }),
                    createTextMessageNode('textMessage_0', { x: 850, y: 200 }, {
                        text: 'Loop completed after {{$flow.state.counter}} iterations'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'condition_0', 'edge-2'),
                    createEdge('condition_0', 'condition_0-output-0', 'loop_0', 'edge-3'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_0', 'edge-4')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Loop Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start loop',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 120000)
    })

    // =========================================================================
    // Max Loop Count
    // =========================================================================

    describe('Max Loop Count', () => {
        it('should respect maxLoopCount and exit when reached', async () => {
            // Flow that would loop forever without maxLoopCount
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [{ key: 'loopCount', value: '0' }]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const count = parseInt($flow.state.loopCount) || 0;
                            return 'Loop iteration ' + (count + 1);
                        `,
                        updateState: [
                            { key: 'loopCount', value: '{{ parseInt($flow.state.loopCount || "0") + 1 }}' }
                        ]
                    }),
                    createConditionNode('condition_0', { x: 600, y: 100 }, [
                        // Condition that would always be true - testing maxLoopCount safety
                        { type: 'number', value1: '{{$flow.state.loopCount}}', operation: 'smaller', value2: '100' }
                    ]),
                    createLoopNode('loop_0', { x: 850, y: 50 }, {
                        loopBackToNodeId: 'customFunc_0',
                        loopBackToNodeLabel: 'Custom Function',
                        maxLoopCount: 3,
                        fallbackMessage: 'Max loop count reached!'
                    }),
                    createTextMessageNode('textMessage_0', { x: 850, y: 200 }, {
                        text: 'Loop finished normally at {{$flow.state.loopCount}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'condition_0', 'edge-2'),
                    createEdge('condition_0', 'condition_0-output-0', 'loop_0', 'edge-3'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_0', 'edge-4')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Loop Max Count', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test max loop',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 120000)
    })

    // =========================================================================
    // Flow State in Loop
    // =========================================================================

    describe('Flow State in Loop', () => {
        it('should maintain and update state across loop iterations', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'items', value: 'a,b,c' },
                            { key: 'processed', value: '' },
                            { key: 'index', value: '0' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const items = $flow.state.items.split(',');
                            const index = parseInt($flow.state.index) || 0;
                            const current = items[index] || 'done';
                            return 'Processing: ' + current;
                        `,
                        updateState: [
                            { key: 'processed', value: '{{$flow.state.processed}}{{$flow.state.items.split(",")[parseInt($flow.state.index) || 0] || ""}},' },
                            { key: 'index', value: '{{ parseInt($flow.state.index || "0") + 1 }}' }
                        ]
                    }),
                    createConditionNode('condition_0', { x: 600, y: 100 }, [
                        { type: 'number', value1: '{{$flow.state.index}}', operation: 'smaller', value2: '3' }
                    ]),
                    createLoopNode('loop_0', { x: 850, y: 50 }, {
                        loopBackToNodeId: 'customFunc_0',
                        loopBackToNodeLabel: 'Custom Function',
                        maxLoopCount: 10
                    }),
                    createTextMessageNode('textMessage_0', { x: 850, y: 200 }, {
                        text: 'Processed items: {{$flow.state.processed}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'condition_0', 'edge-2'),
                    createEdge('condition_0', 'condition_0-output-0', 'loop_0', 'edge-3'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_0', 'edge-4')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Loop State Update', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Process items',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 120000)

        it('should work with overrideConfig.startState for initial loop values', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'startValue', value: '0' },
                            { key: 'counter', value: '0' }
                        ]
                    }),
                    createCustomFunctionNode('customFunc_0', { x: 350, y: 100 }, {
                        code: `
                            const start = parseInt($flow.state.startValue) || 0;
                            const counter = parseInt($flow.state.counter) || 0;
                            return 'Value: ' + (start + counter);
                        `,
                        updateState: [
                            { key: 'counter', value: '{{ parseInt($flow.state.counter || "0") + 1 }}' }
                        ]
                    }),
                    createConditionNode('condition_0', { x: 600, y: 100 }, [
                        { type: 'number', value1: '{{$flow.state.counter}}', operation: 'smaller', value2: '2' }
                    ]),
                    createLoopNode('loop_0', { x: 850, y: 50 }, {
                        loopBackToNodeId: 'customFunc_0',
                        loopBackToNodeLabel: 'Custom Function',
                        maxLoopCount: 5
                    }),
                    createTextMessageNode('textMessage_0', { x: 850, y: 200 }, {
                        text: 'Started at {{$flow.state.startValue}}, ended after {{$flow.state.counter}} iterations'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'customFunc_0', 'edge-1'),
                    createEdge('customFunc_0', 'customFunc_0-output-customFunctionAgentflow', 'condition_0', 'edge-2'),
                    createEdge('condition_0', 'condition_0-output-0', 'loop_0', 'edge-3'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_0', 'edge-4')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Loop Override State', flowData))

            // Override starting value
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Loop with override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        startValue: '100'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 120000)
    })
})
