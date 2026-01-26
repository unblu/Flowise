import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createConditionNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Condition node.
 *
 * Tests the rule-based routing node with different
 * condition types and multiple branches.
 *
 * @see packages/components/nodes/agentflow/Condition/Condition.ts
 */
describe('Condition Node', () => {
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
    // String Conditions
    // =========================================================================

    describe('String Conditions', () => {
        it('should route based on string contains condition', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionNode('condition_0', { x: 350, y: 100 }, [
                        { type: 'string', value1: '{{question}}', operation: 'contains', value2: 'hello' }
                    ]),
                    createTextMessageNode('textMessage_match', { x: 600, y: 50 }, {
                        text: 'Matched: contains hello'
                    }),
                    createTextMessageNode('textMessage_else', { x: 600, y: 200 }, {
                        text: 'Else branch: no match'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'condition_0', 'edge-1'),
                    createEdge('condition_0', 'condition_0-output-0', 'textMessage_match', 'edge-match'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_else', 'edge-else')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Condition Contains', flowData))

            // Test match
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'hello world',
                streaming: false
            })
            expect(response1.status).toBe(200)
            expect(response1.body.text).toContain('Matched')

            // Test no match
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'goodbye',
                streaming: false
            })
            expect(response2.status).toBe(200)
            expect(response2.body.text).toContain('Else branch')
        }, 120000)

        it('should route based on string equals condition', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionNode('condition_0', { x: 350, y: 100 }, [
                        { type: 'string', value1: '{{question}}', operation: 'equal', value2: 'yes' }
                    ]),
                    createTextMessageNode('textMessage_yes', { x: 600, y: 50 }, {
                        text: 'You said yes!'
                    }),
                    createTextMessageNode('textMessage_no', { x: 600, y: 200 }, {
                        text: 'You did not say yes'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'condition_0', 'edge-1'),
                    createEdge('condition_0', 'condition_0-output-0', 'textMessage_yes', 'edge-yes'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_no', 'edge-no')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Condition Equals', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'yes',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('You said yes')
        }, 60000)
    })

    // =========================================================================
    // Multiple Conditions
    // =========================================================================

    describe('Multiple Conditions', () => {
        it('should support multiple condition branches', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionNode('condition_0', { x: 350, y: 100 }, [
                        { type: 'string', value1: '{{question}}', operation: 'contains', value2: 'red' },
                        { type: 'string', value1: '{{question}}', operation: 'contains', value2: 'blue' }
                    ]),
                    createTextMessageNode('textMessage_red', { x: 600, y: 0 }, {
                        text: 'Color: RED'
                    }),
                    createTextMessageNode('textMessage_blue', { x: 600, y: 150 }, {
                        text: 'Color: BLUE'
                    }),
                    createTextMessageNode('textMessage_other', { x: 600, y: 300 }, {
                        text: 'Color: OTHER'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'condition_0', 'edge-1'),
                    createEdge('condition_0', 'condition_0-output-0', 'textMessage_red', 'edge-red'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_blue', 'edge-blue'),
                    createEdge('condition_0', 'condition_0-output-2', 'textMessage_other', 'edge-other')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Condition Multiple', flowData))

            // Test red
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I like red',
                streaming: false
            })
            expect(response1.status).toBe(200)
            expect(response1.body.text).toContain('RED')

            // Test blue
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I prefer blue',
                streaming: false
            })
            expect(response2.status).toBe(200)
            expect(response2.body.text).toContain('BLUE')

            // Test other (else branch)
            const response3 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I like green',
                streaming: false
            })
            expect(response3.status).toBe(200)
            expect(response3.body.text).toContain('OTHER')
        }, 180000)
    })

    // =========================================================================
    // State-Based Conditions
    // =========================================================================

    describe('State-Based Conditions', () => {
        it('should route based on flow state variable', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'userType', value: 'guest' }
                        ]
                    }),
                    createConditionNode('condition_0', { x: 350, y: 100 }, [
                        { type: 'string', value1: '{{$flow.state.userType}}', operation: 'equal', value2: 'premium' }
                    ]),
                    createTextMessageNode('textMessage_premium', { x: 600, y: 50 }, {
                        text: 'Welcome, Premium User!'
                    }),
                    createTextMessageNode('textMessage_guest', { x: 600, y: 200 }, {
                        text: 'Welcome, Guest!'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'condition_0', 'edge-1'),
                    createEdge('condition_0', 'condition_0-output-0', 'textMessage_premium', 'edge-premium'),
                    createEdge('condition_0', 'condition_0-output-1', 'textMessage_guest', 'edge-guest')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Condition State Based', flowData))

            // Default state (guest)
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello',
                streaming: false
            })
            expect(response1.status).toBe(200)
            expect(response1.body.text).toContain('Guest')

            // Override state to premium
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello',
                streaming: false,
                overrideConfig: {
                    startState: { userType: 'premium' }
                }
            })
            expect(response2.status).toBe(200)
            expect(response2.body.text).toContain('Premium')
        }, 120000)
    })
})
