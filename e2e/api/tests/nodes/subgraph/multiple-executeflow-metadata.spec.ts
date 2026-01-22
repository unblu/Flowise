import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for stale subgraph metadata in sequential subgraph executions
 *
 * Bug: When a flow with multiple ExecuteFlow nodes (pointing to different subflows) executes,
 * and multiple messages trigger different branches, the node metadata fields (nodeLabel,
 * parentExecuteFlowNodeId, subgraphFlowId) incorrectly return values from a PREVIOUS
 * subgraph execution instead of the correct current subgraph.
 *
 * Example Scenario:
 * 1. Parent flow has: Start → Condition → Branch A (ExecuteFlow_0 "Greeting") / Branch B (ExecuteFlow_2 "Echo")
 * 2. First message: triggers "Greeting" subflow
 * 3. Second message: triggers "Echo" subflow
 * 4. Bug: Second response shows nodeLabel from "Greeting" instead of "Echo"
 *
 * @see packages/server/src/utils/langgraph/streaming/nodeStatusStreamer.ts
 */
describe('Multiple ExecuteFlow Metadata Bug', () => {
    // Flow IDs for cleanup
    const flowIds: string[] = []

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions - Create Subflows
    // =========================================================================

    /**
     * Creates a simple subflow: UnbluBotStart -> UnbluTextMessage
     * The TextMessage has a unique label to identify which subflow was executed.
     */
    async function createSubflow(name: string, nodeLabel: string, messageText: string): Promise<string> {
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
                        // This is the KEY label we'll check in the bug test
                        label: nodeLabel,
                        name: 'unbluTextMessageAgentflow',
                        version: 1.0,
                        type: 'UnbluTextMessage',
                        color: '#00A6B4',
                        baseClasses: ['UnbluTextMessage'],
                        category: 'Unblu Messages',
                        inputs: {
                            text: messageText,
                            textType: 'SIMPLE_TEXT',
                            waitForResponse: false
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
            throw new Error(`Failed to create subflow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates a parent flow with:
     * Start -> Condition -> Branch A (ExecuteFlow_0 pointing to subflowA)
     *                    -> Branch B (ExecuteFlow_2 pointing to subflowB)
     *
     * The condition checks if the question contains "hello" (case-insensitive)
     * - Contains "hello" → ExecuteFlow_0 (Greeting subflow)
     * - Does not contain "hello" → ExecuteFlow_2 (Echo subflow)
     */
    async function createParentFlowWithCondition(
        name: string,
        subflowAId: string,
        subflowBId: string
    ): Promise<string> {
        const flowData = {
            nodes: [
                {
                    id: 'startAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 200 },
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
                    id: 'conditionAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 200 },
                    data: {
                        id: 'conditionAgentflow_0',
                        label: 'Check for Hello',
                        name: 'conditionAgentflow',
                        version: 1.0,
                        type: 'Condition',
                        color: '#FFB938',
                        baseClasses: ['Condition'],
                        category: 'Agent Flows',
                        inputs: {
                            conditions: [
                                {
                                    type: 'string',
                                    value1: '{{question}}',
                                    operation: 'contains',
                                    value2: 'hello'
                                }
                            ]
                        },
                        outputs: {
                            output: {
                                '0': 'Condition 0 (contains hello)',
                                '1': 'Else (does not contain hello)'
                            }
                        },
                        outputAnchors: [
                            {
                                id: 'conditionAgentflow_0-output-0',
                                label: '0',
                                name: '0'
                            },
                            {
                                id: 'conditionAgentflow_0-output-1',
                                label: '1',
                                name: '1'
                            }
                        ]
                    }
                },
                // ExecuteFlow_0: Greeting subflow (triggered when message contains "hello")
                {
                    id: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 600, y: 100 },
                    data: {
                        id: 'executeFlowAgentflow_0',
                        label: 'Execute Greeting Subflow',
                        name: 'executeFlowAgentflow',
                        version: 2.0,
                        type: 'ExecuteFlow',
                        color: '#a3b18a',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Flow Control',
                        inputs: {
                            executeFlowSelectedFlow: subflowAId,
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
                // ExecuteFlow_2: Echo subflow (triggered when message does NOT contain "hello")
                {
                    id: 'executeFlowAgentflow_2',
                    type: 'agentFlow',
                    position: { x: 600, y: 300 },
                    data: {
                        id: 'executeFlowAgentflow_2',
                        label: 'Execute Echo Subflow',
                        name: 'executeFlowAgentflow',
                        version: 2.0,
                        type: 'ExecuteFlow',
                        color: '#a3b18a',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Flow Control',
                        inputs: {
                            executeFlowSelectedFlow: subflowBId,
                            executeFlowInput: '{{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'executeFlowAgentflow_2-output-executeFlowAgentflow',
                                label: 'ExecuteFlow',
                                name: 'executeFlowAgentflow'
                            }
                        ]
                    }
                },
                // End node after Greeting
                {
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 850, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_0',
                        label: 'Reply After Greeting',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: 'Greeting path completed'
                        }
                    }
                },
                // End node after Echo
                {
                    id: 'directReplyAgentflow_2',
                    type: 'agentFlow',
                    position: { x: 850, y: 300 },
                    data: {
                        id: 'directReplyAgentflow_2',
                        label: 'Reply After Echo',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: 'Echo path completed'
                        }
                    }
                }
            ],
            edges: [
                // Start -> Condition
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'conditionAgentflow_0',
                    targetHandle: 'conditionAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-condition'
                },
                // Condition output 0 (contains hello) -> ExecuteFlow_0
                {
                    source: 'conditionAgentflow_0',
                    sourceHandle: 'conditionAgentflow_0-output-0',
                    target: 'executeFlowAgentflow_0',
                    targetHandle: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-condition-to-executeflow0'
                },
                // Condition output 1 (else) -> ExecuteFlow_2
                {
                    source: 'conditionAgentflow_0',
                    sourceHandle: 'conditionAgentflow_0-output-1',
                    target: 'executeFlowAgentflow_2',
                    targetHandle: 'executeFlowAgentflow_2',
                    type: 'agentFlow',
                    id: 'edge-condition-to-executeflow2'
                },
                // ExecuteFlow_0 -> DirectReply_0
                {
                    source: 'executeFlowAgentflow_0',
                    sourceHandle: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-executeflow0-to-reply0'
                },
                // ExecuteFlow_2 -> DirectReply_2
                {
                    source: 'executeFlowAgentflow_2',
                    sourceHandle: 'executeFlowAgentflow_2-output-executeFlowAgentflow',
                    target: 'directReplyAgentflow_2',
                    targetHandle: 'directReplyAgentflow_2',
                    type: 'agentFlow',
                    id: 'edge-executeflow2-to-reply2'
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

    // =========================================================================
    // Bug Reproduction Tests
    // =========================================================================

    describe('Sequential Subgraph Execution Metadata', () => {
        let greetingSubflowId: string
        let echoSubflowId: string
        let parentFlowId: string

        beforeAll(async () => {
            // Create two distinct subflows with different node labels
            greetingSubflowId = await createSubflow(
                'E2E - Greeting Subflow',
                'Greeting Message',  // Unique node label
                'Hello! How can I help you?'
            )

            echoSubflowId = await createSubflow(
                'E2E - Echo Subflow',
                'Echo Message',  // Different unique node label
                'You said: {{question}}'
            )

            // Create parent flow that routes to different subflows based on condition
            parentFlowId = await createParentFlowWithCondition(
                'E2E - Parent with Multiple ExecuteFlow',
                greetingSubflowId,
                echoSubflowId
            )
        })

        it('should return correct metadata for the FIRST subflow execution (Greeting)', async () => {
            // Send message that triggers the Greeting subflow (contains "hello")
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'hello there',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.agentFlowExecutedData).toBeDefined()

            // Find the subgraph node from the Greeting subflow
            const subgraphNode = response.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )

            expect(subgraphNode).toBeDefined()

            // Verify metadata points to the GREETING subflow
            expect(subgraphNode.nodeLabel).toBe('Greeting Message')
            expect(subgraphNode.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
            expect(subgraphNode.subgraphFlowId).toBe(greetingSubflowId)
        })

        it('should return correct metadata for the SECOND subflow execution (Echo) - BUG REPRODUCTION', async () => {
            // Send message that triggers the Echo subflow (does NOT contain "hello")
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test message without greeting',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.agentFlowExecutedData).toBeDefined()

            // Find the subgraph node from the Echo subflow
            const subgraphNode = response.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )

            expect(subgraphNode).toBeDefined()

            // BUG: Before fix, this would return "Greeting Message" instead of "Echo Message"
            // because the subgraph context stack wasn't being cleared between executions
            expect(subgraphNode.nodeLabel).toBe('Echo Message')
            expect(subgraphNode.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_2')
            expect(subgraphNode.subgraphFlowId).toBe(echoSubflowId)
        })

        it('should correctly identify metadata when alternating between subflows', async () => {
            // First: trigger Echo (no "hello")
            const response1 = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'just a test',
                streaming: false
            })

            expect(response1.status).toBe(200)
            const subgraphNode1 = response1.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            expect(subgraphNode1.nodeLabel).toBe('Echo Message')
            expect(subgraphNode1.subgraphFlowId).toBe(echoSubflowId)

            // Second: trigger Greeting (contains "hello")
            const response2 = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'hello again',
                streaming: false
            })

            expect(response2.status).toBe(200)
            const subgraphNode2 = response2.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            expect(subgraphNode2.nodeLabel).toBe('Greeting Message')
            expect(subgraphNode2.subgraphFlowId).toBe(greetingSubflowId)

            // Third: trigger Echo again (no "hello")
            const response3 = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'final test',
                streaming: false
            })

            expect(response3.status).toBe(200)
            const subgraphNode3 = response3.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            expect(subgraphNode3.nodeLabel).toBe('Echo Message')
            expect(subgraphNode3.subgraphFlowId).toBe(echoSubflowId)
        })
    })

    // =========================================================================
    // Sequential TextMessage Nodes Test
    // =========================================================================

    describe('Sequential TextMessage Nodes Metadata', () => {
        let linearFlowId: string

        /**
         * Creates a linear flow with multiple TextMessage nodes:
         * UnbluBotStart → TextMessage_0 → TextMessage_1 → TextMessage_2
         *
         * Each TextMessage has a unique label to verify correct metadata tracking.
         */
        async function createLinearFlowWithMultipleTextMessages(): Promise<string> {
            const flowData = {
                nodes: [
                    {
                        id: 'unbluBotStartAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'unbluBotStartAgentflow_0',
                            label: 'Unblu Bot',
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
                        position: { x: 300, y: 100 },
                        data: {
                            id: 'unbluTextMessageAgentflow_0',
                            label: 'Text Message 0',
                            name: 'unbluTextMessageAgentflow',
                            version: 1.0,
                            type: 'UnbluTextMessage',
                            color: '#00A6B4',
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: 'This is message 0',
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: false
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_0-output-next',
                                    label: 'Next',
                                    name: 'next'
                                }
                            ]
                        }
                    },
                    {
                        id: 'unbluTextMessageAgentflow_1',
                        type: 'agentFlow',
                        position: { x: 500, y: 100 },
                        data: {
                            id: 'unbluTextMessageAgentflow_1',
                            label: 'Text Message 1',
                            name: 'unbluTextMessageAgentflow',
                            version: 1.0,
                            type: 'UnbluTextMessage',
                            color: '#00A6B4',
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: 'This is message 1',
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: false
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_1-output-next',
                                    label: 'Next',
                                    name: 'next'
                                }
                            ]
                        }
                    },
                    {
                        id: 'unbluTextMessageAgentflow_2',
                        type: 'agentFlow',
                        position: { x: 700, y: 100 },
                        data: {
                            id: 'unbluTextMessageAgentflow_2',
                            label: 'Text Message 2',
                            name: 'unbluTextMessageAgentflow',
                            version: 1.0,
                            type: 'UnbluTextMessage',
                            color: '#00A6B4',
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: 'This is message 2',
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: false
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_2-output-next',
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
                        id: 'edge-start-to-msg0'
                    },
                    {
                        source: 'unbluTextMessageAgentflow_0',
                        sourceHandle: 'unbluTextMessageAgentflow_0-output-next',
                        target: 'unbluTextMessageAgentflow_1',
                        targetHandle: 'unbluTextMessageAgentflow_1',
                        type: 'agentFlow',
                        id: 'edge-msg0-to-msg1'
                    },
                    {
                        source: 'unbluTextMessageAgentflow_1',
                        sourceHandle: 'unbluTextMessageAgentflow_1-output-next',
                        target: 'unbluTextMessageAgentflow_2',
                        targetHandle: 'unbluTextMessageAgentflow_2',
                        type: 'agentFlow',
                        id: 'edge-msg1-to-msg2'
                    }
                ]
            }

            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - Linear Flow with Multiple TextMessages',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(flowData)
            })

            if (response.status !== 200 && response.status !== 201) {
                throw new Error(`Failed to create linear flow: ${response.status} - ${JSON.stringify(response.body)}`)
            }

            flowIds.push(response.body.id)
            return response.body.id
        }

        beforeAll(async () => {
            linearFlowId = await createLinearFlowWithMultipleTextMessages()
        })

        it('should return correct metadata for each sequential TextMessage node', async () => {
            const response = await authPost(`/api/v1/prediction/${linearFlowId}`, {
                question: 'test sequential messages',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.agentFlowExecutedData).toBeDefined()

            const executedData = response.body.agentFlowExecutedData

            // Find all TextMessage nodes
            const textMessage0 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_0')
            const textMessage1 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_1')
            const textMessage2 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_2')

            // Verify all three TextMessage nodes were executed
            expect(textMessage0).toBeDefined()
            expect(textMessage1).toBeDefined()
            expect(textMessage2).toBeDefined()

            // Verify each has its correct unique label
            expect(textMessage0.nodeLabel).toBe('Text Message 0')
            expect(textMessage1.nodeLabel).toBe('Text Message 1')
            expect(textMessage2.nodeLabel).toBe('Text Message 2')

            // Verify correct execution order via previousNodeIds
            expect(textMessage0.previousNodeIds).toContain('unbluBotStartAgentflow_0')
            expect(textMessage1.previousNodeIds).toContain('unbluTextMessageAgentflow_0')
            expect(textMessage2.previousNodeIds).toContain('unbluTextMessageAgentflow_1')

            // These are NOT subgraph nodes (they're in the main flow)
            expect(textMessage0.isSubgraphNode).toBeUndefined()
            expect(textMessage1.isSubgraphNode).toBeUndefined()
            expect(textMessage2.isSubgraphNode).toBeUndefined()
        })

        it('should maintain correct metadata on repeated executions', async () => {
            // Execute the flow multiple times to ensure no metadata leakage
            for (let i = 0; i < 3; i++) {
                const response = await authPost(`/api/v1/prediction/${linearFlowId}`, {
                    question: `execution ${i + 1}`,
                    streaming: false
                })

                expect(response.status).toBe(200)

                const executedData = response.body.agentFlowExecutedData
                const textMessage0 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_0')
                const textMessage1 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_1')
                const textMessage2 = executedData.find((n: any) => n.nodeId === 'unbluTextMessageAgentflow_2')

                // Labels should be consistent across all executions
                expect(textMessage0.nodeLabel).toBe('Text Message 0')
                expect(textMessage1.nodeLabel).toBe('Text Message 1')
                expect(textMessage2.nodeLabel).toBe('Text Message 2')
            }
        })
    })

    // =========================================================================
    // Subflows with Multiple TextMessages (User's exact bug scenario)
    // =========================================================================

    describe('Subflows with Multiple Sequential TextMessages', () => {
        let subflowAId: string  // Has TextMessage_0, TextMessage_1
        let subflowBId: string  // Also has TextMessage_0, TextMessage_1 (same IDs!)
        let parentFlowId: string

        /**
         * Creates a subflow with multiple TextMessage nodes:
         * UnbluBotStart → TextMessage_0 → TextMessage_1
         */
        async function createSubflowWithMultipleTextMessages(
            name: string,
            label0: string,
            label1: string,
            text0: string,
            text1: string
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
                        position: { x: 300, y: 100 },
                        data: {
                            id: 'unbluTextMessageAgentflow_0',
                            label: label0,
                            name: 'unbluTextMessageAgentflow',
                            version: 1.0,
                            type: 'UnbluTextMessage',
                            color: '#00A6B4',
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: text0,
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: false
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_0-output-next',
                                    label: 'Next',
                                    name: 'next'
                                }
                            ]
                        }
                    },
                    {
                        id: 'unbluTextMessageAgentflow_1',
                        type: 'agentFlow',
                        position: { x: 500, y: 100 },
                        data: {
                            id: 'unbluTextMessageAgentflow_1',
                            label: label1,
                            name: 'unbluTextMessageAgentflow',
                            version: 1.0,
                            type: 'UnbluTextMessage',
                            color: '#00A6B4',
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: text1,
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: false
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_1-output-next',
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
                        id: 'edge-start-to-msg0'
                    },
                    {
                        source: 'unbluTextMessageAgentflow_0',
                        sourceHandle: 'unbluTextMessageAgentflow_0-output-next',
                        target: 'unbluTextMessageAgentflow_1',
                        targetHandle: 'unbluTextMessageAgentflow_1',
                        type: 'agentFlow',
                        id: 'edge-msg0-to-msg1'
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

        beforeAll(async () => {
            // Create two subflows with SAME node IDs but DIFFERENT labels
            // This is the exact scenario from the user's bug report
            subflowAId = await createSubflowWithMultipleTextMessages(
                'E2E - Greeting Subflow (Multi-TextMessage)',
                'Greeting',           // label for TextMessage_0
                'Greeting Follow-up', // label for TextMessage_1
                'Hello!',
                'How can I help you?'
            )

            subflowBId = await createSubflowWithMultipleTextMessages(
                'E2E - Echo Subflow (Multi-TextMessage)',
                'Text Message 0',     // label for TextMessage_0
                'Text Message 1',     // label for TextMessage_1
                'You said: {{question}}',
                'But do you like vegetables?'
            )

            // Create parent flow that routes to different subflows
            parentFlowId = await createParentFlowWithCondition(
                'E2E - Parent with Multi-TextMessage Subflows',
                subflowAId,
                subflowBId
            )
        })

        it('should return correct labels for subflow A (Greeting) with multiple TextMessages', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'hello there',
                streaming: false
            })

            expect(response.status).toBe(200)

            const executedData = response.body.agentFlowExecutedData

            // Find TextMessage nodes from subflow A
            const textMsg0 = executedData.find(
                (n: any) => n.isSubgraphNode && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            const textMsg1 = executedData.find(
                (n: any) => n.isSubgraphNode && n.nodeId === 'unbluTextMessageAgentflow_1'
            )

            expect(textMsg0).toBeDefined()
            expect(textMsg1).toBeDefined()

            // Should have labels from subflow A (Greeting)
            expect(textMsg0.nodeLabel).toBe('Greeting')
            expect(textMsg1.nodeLabel).toBe('Greeting Follow-up')
            expect(textMsg0.subgraphFlowId).toBe(subflowAId)
            expect(textMsg1.subgraphFlowId).toBe(subflowAId)
            expect(textMsg0.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
            expect(textMsg1.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
        })

        it('should return correct labels for subflow B (Echo) - USER BUG SCENARIO', async () => {
            // This is the EXACT bug scenario the user reported:
            // After executing subflow A, executing subflow B returned wrong labels
            // NOTE: Message must NOT contain "hello" to trigger the Echo path!
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test message for echo path',
                streaming: false
            })

            expect(response.status).toBe(200)

            const executedData = response.body.agentFlowExecutedData

            // Find TextMessage nodes from subflow B
            const textMsg0 = executedData.find(
                (n: any) => n.isSubgraphNode && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            const textMsg1 = executedData.find(
                (n: any) => n.isSubgraphNode && n.nodeId === 'unbluTextMessageAgentflow_1'
            )

            expect(textMsg0).toBeDefined()
            expect(textMsg1).toBeDefined()

            // First check subgraphFlowId to see if we're even looking at the right subflow
            expect(textMsg0.subgraphFlowId).toBe(subflowBId)
            expect(textMsg1.subgraphFlowId).toBe(subflowBId)

            // Then check the labels
            // BUG FIX: Before fix, these would return "Greeting" and "Greeting Follow-up"
            // Now they should correctly return labels from subflow B
            expect(textMsg0.nodeLabel).toBe('Text Message 0')
            expect(textMsg1.nodeLabel).toBe('Text Message 1')  // User's exact bug!
            expect(textMsg0.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_2')
            expect(textMsg1.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_2')
        })
    })

    // =========================================================================
    // Same Session Tests (Using chatId)
    // =========================================================================

    describe('Same Session Sequential Execution', () => {
        let greetingSubflowId: string
        let echoSubflowId: string
        let parentFlowId: string
        let sharedChatId: string

        beforeAll(async () => {
            // Create subflows
            greetingSubflowId = await createSubflow(
                'E2E - Session Greeting Subflow',
                'Session Greeting',
                'Hello from session!'
            )

            echoSubflowId = await createSubflow(
                'E2E - Session Echo Subflow',
                'Session Echo',
                'Session echo: {{question}}'
            )

            // Create parent flow
            parentFlowId = await createParentFlowWithCondition(
                'E2E - Session Parent Flow',
                greetingSubflowId,
                echoSubflowId
            )
        })

        it('should correctly track metadata across multiple messages in the SAME session', async () => {
            // First message - get chatId
            const response1 = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'hello session',
                streaming: false
            })

            expect(response1.status).toBe(200)
            sharedChatId = response1.body.chatId

            const subgraphNode1 = response1.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            expect(subgraphNode1.nodeLabel).toBe('Session Greeting')
            expect(subgraphNode1.subgraphFlowId).toBe(greetingSubflowId)

            // Second message - same session, different branch
            const response2 = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'echo this please',
                chatId: sharedChatId,
                streaming: false
            })

            expect(response2.status).toBe(200)

            // BUG: This was failing because context from first message persisted
            const subgraphNode2 = response2.body.agentFlowExecutedData.find(
                (n: any) => n.isSubgraphNode === true && n.nodeId === 'unbluTextMessageAgentflow_0'
            )
            expect(subgraphNode2.nodeLabel).toBe('Session Echo')
            expect(subgraphNode2.subgraphFlowId).toBe(echoSubflowId)
            expect(subgraphNode2.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_2')
        })
    })
})
