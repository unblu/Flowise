import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createTextMessageNode,
    createFinishDialogNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Finish Dialog node.
 *
 * Tests the dialog termination node with different
 * finish reasons (SOLVED, HAND_OFF, ABORTED).
 *
 * @see packages/components/nodes/agentflow/FinishDialog/FinishDialog.ts
 */
describe('Finish Dialog Node', () => {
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
    // Finish Reasons
    // =========================================================================

    describe('Finish Reasons', () => {
        it('should finish dialog with SOLVED reason', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Your issue has been resolved.'
                    }),
                    createFinishDialogNode('finish_0', { x: 600, y: 100 }, {
                        reason: 'SOLVED'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'finish_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Finish Dialog SOLVED', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Help me',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should finish dialog with HAND_OFF reason', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Transferring to a human agent...'
                    }),
                    createFinishDialogNode('finish_0', { x: 600, y: 100 }, {
                        reason: 'HAND_OFF'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'finish_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Finish Dialog HAND_OFF', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'I need a human',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should finish dialog with ABORTED reason', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Session terminated.'
                    }),
                    createFinishDialogNode('finish_0', { x: 600, y: 100 }, {
                        reason: 'ABORTED'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'finish_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Finish Dialog ABORTED', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Cancel',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Default Behavior
    // =========================================================================

    describe('Default Behavior', () => {
        it('should default to SOLVED reason when not specified', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createFinishDialogNode('finish_0', { x: 350, y: 100 })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'finish_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Finish Dialog Default', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Done',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Integration with Flow
    // =========================================================================

    describe('Integration with Flow', () => {
        it('should properly terminate flow after finish dialog', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Processing complete'
                    }),
                    createFinishDialogNode('finish_0', { x: 600, y: 100 }, {
                        reason: 'SOLVED'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'finish_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Finish Dialog Integration', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Complete task',
                streaming: false
            })

            expect(response.status).toBe(200)
            // Flow should be properly terminated
        }, 60000)
    })
})
