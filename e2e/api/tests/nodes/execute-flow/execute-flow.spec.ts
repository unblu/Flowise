import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createExecuteFlowNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Execute Flow node.
 *
 * Tests the subflow execution node that calls other agentflows
 * and passes data between parent and child flows.
 *
 * @see packages/components/nodes/agentflow/ExecuteFlow/ExecuteFlow.ts
 */
describe('Execute Flow Node', () => {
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
    // Basic Subflow Execution
    // =========================================================================

    describe('Basic Subflow Execution', () => {
        it('should execute a simple subflow and return its result', async () => {
            // Create subflow first
            const subflowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Subflow response: processed {{question}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }
            const subflowId = track(await createAgentFlow('E2E - Execute Flow Subflow', subflowData))

            // Create parent flow that calls the subflow
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlow_0', { x: 350, y: 100 }, subflowId, {
                        input: '{{question}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Parent received: {{executeFlow_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'executeFlow_0', 'edge-1'),
                    createEdge('executeFlow_0', 'executeFlow_0-output-executeFlowAgentflow', 'textMessage_0', 'edge-2')
                ]
            }
            const parentFlowId = track(await createAgentFlow('E2E - Execute Flow Parent', parentFlowData))

            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test input',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Parent received')
        }, 120000)

        it('should pass custom input to subflow', async () => {
            // Create subflow
            const subflowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Received: {{question}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }
            const subflowId = track(await createAgentFlow('E2E - Execute Flow Subflow Custom Input', subflowData))

            // Create parent flow with custom input
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlow_0', { x: 350, y: 100 }, subflowId, {
                        input: 'Custom static input'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Result: {{executeFlow_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'executeFlow_0', 'edge-1'),
                    createEdge('executeFlow_0', 'executeFlow_0-output-executeFlowAgentflow', 'textMessage_0', 'edge-2')
                ]
            }
            const parentFlowId = track(await createAgentFlow('E2E - Execute Flow Custom Input', parentFlowData))

            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'ignored input',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 120000)
    })

    // =========================================================================
    // Nested Subflows
    // =========================================================================

    describe('Nested Subflows', () => {
        it('should execute nested subflows (parent -> child -> grandchild)', async () => {
            // Create grandchild flow
            const grandchildFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Grandchild result'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }
            const grandchildId = track(await createAgentFlow('E2E - Grandchild Flow', grandchildFlowData))

            // Create child flow that calls grandchild
            const childFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlow_0', { x: 350, y: 100 }, grandchildId),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Child received: {{executeFlow_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'executeFlow_0', 'edge-1'),
                    createEdge('executeFlow_0', 'executeFlow_0-output-executeFlowAgentflow', 'textMessage_0', 'edge-2')
                ]
            }
            const childId = track(await createAgentFlow('E2E - Child Flow', childFlowData))

            // Create parent flow that calls child
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlow_0', { x: 350, y: 100 }, childId),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Parent received: {{executeFlow_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'executeFlow_0', 'edge-1'),
                    createEdge('executeFlow_0', 'executeFlow_0-output-executeFlowAgentflow', 'textMessage_0', 'edge-2')
                ]
            }
            const parentId = track(await createAgentFlow('E2E - Parent Nested Flow', parentFlowData))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test nested',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Parent received')
        }, 180000)
    })

    // =========================================================================
    // Flow State Passing
    // =========================================================================

    describe('Flow State Passing', () => {
        it('should pass state variables to subflow via input', async () => {
            // Create subflow that uses input
            const subflowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Subflow got: {{question}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }
            const subflowId = track(await createAgentFlow('E2E - Subflow State', subflowData))

            // Create parent flow with state variable passed to subflow
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'importantData', value: 'secret-value' }
                        ]
                    }),
                    createExecuteFlowNode('executeFlow_0', { x: 350, y: 100 }, subflowId, {
                        input: 'Data: {{$flow.state.importantData}}'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Done: {{executeFlow_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'executeFlow_0', 'edge-1'),
                    createEdge('executeFlow_0', 'executeFlow_0-output-executeFlowAgentflow', 'textMessage_0', 'edge-2')
                ]
            }
            const parentId = track(await createAgentFlow('E2E - Parent State Pass', parentFlowData))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Pass state',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 120000)
    })
})
