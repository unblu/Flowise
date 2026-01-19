import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for HumanInput Node interrupt behavior.
 *
 * Tests whether the agentFlowExecutedData contains proper output data
 * when the HumanInput node interrupts the flow.
 *
 * @see packages/components/nodes/agentflow/HumanInput/HumanInput.ts
 */
describe('HumanInput Node - Interrupt Behavior', () => {
    // Flow IDs for cleanup
    const flowIds: string[] = []

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    /**
     * Creates a flow with Start -> HumanInput -> DirectReply
     */
    async function createHumanInputFlow(name: string, description: string): Promise<string> {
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
                    id: 'humanInputAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'humanInputAgentflow_0',
                        label: 'Human Input',
                        name: 'humanInputAgentflow',
                        version: 1.0,
                        type: 'HumanInput',
                        color: '#6E6EFD',
                        baseClasses: ['HumanInput'],
                        category: 'Agent Flows',
                        inputs: {
                            humanInputDescriptionType: 'fixed',
                            humanInputDescription: description,
                            humanInputEnableFeedback: false
                        },
                        outputAnchors: [
                            {
                                id: 'humanInputAgentflow_0-output-proceed',
                                label: 'Proceed',
                                name: 'proceed'
                            },
                            {
                                id: 'humanInputAgentflow_0-output-reject',
                                label: 'Reject',
                                name: 'reject'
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
                            directReplyMessage: 'User proceeded!'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'humanInputAgentflow_0',
                    targetHandle: 'humanInputAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-humaninput'
                },
                {
                    source: 'humanInputAgentflow_0',
                    sourceHandle: 'humanInputAgentflow_0-output-proceed',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-humaninput-to-reply'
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
            throw new Error(`Failed to create flow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates a parent flow that calls a subflow via ExecuteFlow
     */
    async function createParentFlow(name: string, subflowId: string): Promise<string> {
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
                        version: 1.0,
                        type: 'ExecuteFlow',
                        color: '#FF9800',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Agent Flows',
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
                            directReplyMessage: 'Subflow completed: {{executeFlowAgentflow_0}}'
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
     * Helper to find HumanInput node in executedData
     */
    function findHumanInputNode(executedData: any[], isSubgraph: boolean = false): any {
        return executedData?.find(
            (item: any) =>
                (item.nodeId === 'humanInputAgentflow_0' || item.data?.name === 'humanInputAgentflow') &&
                (isSubgraph ? item.isSubgraphNode === true : true)
        )
    }

    // =========================================================================
    // Direct Call Tests
    // =========================================================================

    describe('Direct Call', () => {
        it('should interrupt and include node data in agentFlowExecutedData', async () => {
            const description = 'Please review and approve this action'
            const flowId = await createHumanInputFlow('E2E - HumanInput Direct', description)

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test input',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)
            expect(response.body.humanInputAction).toBeDefined()
            expect(response.body.agentFlowExecutedData).toBeDefined()

            // Verify humanInputAction structure
            expect(response.body.humanInputAction.data.description).toBe(description)
            expect(response.body.humanInputAction.data.nodeId).toBe('humanInputAgentflow_0')

            // Find the HumanInput node in executedData
            const humanInputNode = findHumanInputNode(response.body.agentFlowExecutedData)
            expect(humanInputNode).toBeDefined()
            expect(humanInputNode.status).toBe('STOPPED')

            console.log('HumanInput Direct - executedData:', JSON.stringify(humanInputNode, null, 2))

            // Check if output has meaningful data
            // Note: HumanInput doesn't have nodeResult like UnbluTextMessage,
            // but should still have proper output structure
            expect(humanInputNode.data).toBeDefined()
        })

        it('should complete flow after user proceeds', async () => {
            const flowId = await createHumanInputFlow('E2E - HumanInput Resume', 'Approve to continue')

            // First call - should interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test input',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Resume with user approval
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: '',
                chatId,
                humanInput: { type: 'proceed' },
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            expect(resumeResponse.body.text).toContain('User proceeded!')
        })
    })

    // =========================================================================
    // Via Parent (ExecuteFlow) Tests
    // =========================================================================

    describe('Via Parent (ExecuteFlow)', () => {
        it('should interrupt entire workflow when HumanInput is in subflow', async () => {
            const description = 'Subflow approval required'
            const subflowId = await createHumanInputFlow('E2E - HumanInput Subflow', description)
            const parentId = await createParentFlow('E2E - Parent with HumanInput', subflowId)

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test via parent',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)
            expect(response.body.humanInputAction).toBeDefined()
            expect(response.body.agentFlowExecutedData).toBeDefined()

            // Verify interrupt propagated from subflow
            expect(response.body.humanInputAction.data.description).toBe(description)

            // Find subgraph node
            const humanInputNode = findHumanInputNode(response.body.agentFlowExecutedData, true)

            if (humanInputNode) {
                expect(humanInputNode.isSubgraphNode).toBe(true)
                expect(humanInputNode.subgraphDepth).toBe(1)
                expect(humanInputNode.status).toBe('STOPPED')
                console.log('HumanInput Subgraph - executedData:', JSON.stringify(humanInputNode, null, 2))
            } else {
                console.log('All nodes:', response.body.agentFlowExecutedData?.map((n: any) => ({
                    nodeId: n.nodeId,
                    isSubgraphNode: n.isSubgraphNode,
                    status: n.status
                })))
            }
        })

        it('should complete parent flow after user proceeds in subflow', async () => {
            const subflowId = await createHumanInputFlow('E2E - HumanInput Subflow Resume', 'Approve subflow')
            const parentId = await createParentFlow('E2E - Parent Resume', subflowId)

            // First call - should interrupt at subflow's HumanInput
            const interruptResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test resume',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Resume with user approval
            const resumeResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: '',
                chatId,
                humanInput: { type: 'proceed' },
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            expect(resumeResponse.body.text).toContain('Subflow completed')
        })
    })
})
