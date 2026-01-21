import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for Unblu TextMessage Node with waitForResponse flag.
 *
 * Tests the bug: When waitForResponse=true, the agentFlowExecutedData should
 * contain output.nodeResult with TextPostMessageData format, but it's missing.
 *
 * @see packages/components/nodes/agentflow/UnbluMessages/TextMessage/TextMessage.ts
 */
describe('Unblu TextMessage Node - Interrupt Behavior', () => {
    // Flow IDs for cleanup
    const flowIds: string[] = []

    afterAll(async () => {
        // Cleanup all created flows
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    /**
     * Creates a subflow with UnbluBotStart -> UnbluTextMessage
     */
    async function createUnbluTextMessageFlow(
        name: string,
        waitForResponse: boolean,
        messageText: string = 'Test message'
    ): Promise<string> {
        const flowData = {
            nodes: [
                {
                    id: 'unbluBotStartAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'unbluBotStartAgentflow_0',
                        label: 'Unblu Bot Start',
                        name: 'unbluBotStartAgentflow',
                        version: 1.0,
                        type: 'UnbluBotStart',
                        color: '#00A6B4',
                        hideInput: true,
                        baseClasses: ['UnbluBotStart'],
                        category: 'Unblu',
                        inputs: {},
                        outputAnchors: [
                            {
                                id: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                                label: 'Unblu Bot Start',
                                name: 'unbluBotStartAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'unbluTextMessageAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 400, y: 100 },
                    data: {
                        id: 'unbluTextMessageAgentflow_0',
                        label: 'Unblu Text Message',
                        name: 'unbluTextMessageAgentflow',
                        version: 1.0,
                        type: 'UnbluTextMessage',
                        color: '#00A6B4',
                        hideOutput: !waitForResponse, // Show output anchor if waiting
                        baseClasses: ['UnbluTextMessage'],
                        category: 'Unblu Messages',
                        inputs: {
                            text: messageText,
                            textType: 'SIMPLE_TEXT',
                            waitForResponse,
                            ...(waitForResponse && {
                                quickReplies: [
                                    { text: 'Option A' },
                                    { text: 'Option B' },
                                    { text: 'Option C' }
                                ]
                            })
                        },
                        outputAnchors: [
                            {
                                id: 'unbluTextMessageAgentflow_0-output-next',
                                label: 'Next',
                                name: 'next'
                            }
                        ]
                    }
                }
            ],
            edges: [
                {
                    source: 'unbluBotStartAgentflow_0',
                    sourceHandle: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                    target: 'unbluTextMessageAgentflow_0',
                    targetHandle: 'unbluTextMessageAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-textmessage'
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
     * Creates a parent flow with Start -> ExecuteFlow -> DirectReply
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
                            directReplyMessage: 'Result: {{executeFlowAgentflow_0}}'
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
                    id: 'edge-executeflow-to-directreply'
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
     * Helper to find UnbluTextMessage node in executedData
     */
    function findUnbluTextMessageNode(executedData: any[]): any {
        return executedData?.find(
            (item: any) =>
                item.nodeId === 'unbluTextMessageAgentflow_0' ||
                item.data?.name === 'unbluTextMessageAgentflow'
        )
    }

    /**
     * Validates TextPostMessageData structure
     */
    function expectValidTextPostMessageData(nodeResult: any, expectedText: string) {
        expect(nodeResult).toBeDefined()
        expect(nodeResult.$_type).toBe('TextPostMessageData')
        expect(nodeResult.type).toBe('TEXT')
        expect(nodeResult.text).toBe(expectedText)
        expect(nodeResult.textType).toBe('SIMPLE_TEXT')
    }

    // =========================================================================
    // Direct Call Tests
    // =========================================================================

    describe('Direct Call', () => {
        describe('waitForResponse = false', () => {
            it('should return output.nodeResult with TextPostMessageData', async () => {
                const messageText = 'Message without waiting'
                const flowId = await createUnbluTextMessageFlow(
                    'E2E - UnbluTextMessage Direct (no wait)',
                    false,
                    messageText
                )

                const response = await authPost(`/api/v1/prediction/${flowId}`, {
                    question: 'Test input',
                    streaming: false
                })

                expect(response.status).toBe(200)
                expect(response.body.isInterrupted).toBeFalsy()
                expect(response.body.agentFlowExecutedData).toBeDefined()

                const unbluNode = findUnbluTextMessageNode(response.body.agentFlowExecutedData)
                expect(unbluNode).toBeDefined()
                expect(unbluNode.status).toBe('FINISHED')

                const nodeResult = unbluNode?.data?.output?.nodeResult
                expectValidTextPostMessageData(nodeResult, messageText)
            })
        })

        describe('waitForResponse = true', () => {
            it('should be interrupted and return output.nodeResult with TextPostMessageData', async () => {
                const messageText = 'Please select an option'
                const flowId = await createUnbluTextMessageFlow(
                    'E2E - UnbluTextMessage Direct (wait)',
                    true,
                    messageText
                )

                const response = await authPost(`/api/v1/prediction/${flowId}`, {
                    question: 'Test input',
                    streaming: false
                })

                expect(response.status).toBe(200)
                expect(response.body.isInterrupted).toBe(true)
                expect(response.body.humanInputAction).toBeDefined()
                expect(response.body.agentFlowExecutedData).toBeDefined()

                // Verify humanInputAction has quickReplies
                expect(response.body.humanInputAction.elements).toBeDefined()
                expect(response.body.humanInputAction.elements.length).toBeGreaterThan(0)

                const unbluNode = findUnbluTextMessageNode(response.body.agentFlowExecutedData)
                expect(unbluNode).toBeDefined()
                expect(unbluNode.status).toBe('STOPPED')

                // BUG: nodeResult should be present but is missing
                const nodeResult = unbluNode?.data?.output?.nodeResult
                console.log('Direct (wait) nodeResult:', JSON.stringify(nodeResult))

                // THIS IS THE BUG - uncomment when fixed:
                // expectValidTextPostMessageData(nodeResult, messageText)
                expect(nodeResult).toBeDefined() // Currently fails!
            })
        })
    })

    // =========================================================================
    // Via Parent (ExecuteFlow) Tests
    // =========================================================================

    describe('Via Parent (ExecuteFlow)', () => {
        describe('waitForResponse = false', () => {
            it('should return output.nodeResult with TextPostMessageData in subgraph', async () => {
                const messageText = 'Subflow message without waiting'
                const subflowId = await createUnbluTextMessageFlow(
                    'E2E - UnbluTextMessage Subflow (no wait)',
                    false,
                    messageText
                )

                const parentId = await createParentFlow(
                    'E2E - Parent with UnbluTextMessage (no wait)',
                    subflowId
                )

                const response = await authPost(`/api/v1/prediction/${parentId}`, {
                    question: 'Test via parent',
                    streaming: false
                })

                expect(response.status).toBe(200)
                expect(response.body.isInterrupted).toBeFalsy()
                expect(response.body.agentFlowExecutedData).toBeDefined()

                // Find subgraph node
                const unbluNode = response.body.agentFlowExecutedData?.find(
                    (item: any) =>
                        item.nodeId === 'unbluTextMessageAgentflow_0' &&
                        item.isSubgraphNode === true
                )

                expect(unbluNode).toBeDefined()
                expect(unbluNode.isSubgraphNode).toBe(true)
                expect(unbluNode.subgraphDepth).toBe(1)
                expect(unbluNode.status).toBe('FINISHED')

                const nodeResult = unbluNode?.data?.output?.nodeResult
                expectValidTextPostMessageData(nodeResult, messageText)
            })
        })

        describe('waitForResponse = true', () => {
            it('should be interrupted and return output.nodeResult with TextPostMessageData in subgraph', async () => {
                const messageText = 'Subflow message waiting for response'
                const subflowId = await createUnbluTextMessageFlow(
                    'E2E - UnbluTextMessage Subflow (wait)',
                    true,
                    messageText
                )

                const parentId = await createParentFlow(
                    'E2E - Parent with UnbluTextMessage (wait)',
                    subflowId
                )

                const response = await authPost(`/api/v1/prediction/${parentId}`, {
                    question: 'Test via parent with wait',
                    streaming: false
                })

                expect(response.status).toBe(200)
                expect(response.body.isInterrupted).toBe(true)
                expect(response.body.humanInputAction).toBeDefined()
                expect(response.body.agentFlowExecutedData).toBeDefined()

                // Find subgraph node
                const unbluNode = response.body.agentFlowExecutedData?.find(
                    (item: any) =>
                        item.nodeId === 'unbluTextMessageAgentflow_0' &&
                        item.isSubgraphNode === true
                )

                expect(unbluNode).toBeDefined()
                expect(unbluNode.isSubgraphNode).toBe(true)
                expect(unbluNode.status).toBe('STOPPED')

                // BUG: nodeResult should be present but is missing
                const nodeResult = unbluNode?.data?.output?.nodeResult
                console.log('Parent (wait) nodeResult:', JSON.stringify(nodeResult))

                // THIS IS THE BUG - uncomment when fixed:
                // expectValidTextPostMessageData(nodeResult, messageText)
                expect(nodeResult).toBeDefined() // Currently fails!
            })
        })
    })
})
