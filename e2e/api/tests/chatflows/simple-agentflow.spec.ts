import { authPost, authDelete } from '../../helpers/auth'

/**
 * Basic Agentflow execution tests.
 *
 * These tests verify that the core Agentflow infrastructure works correctly.
 * Used as a baseline to ensure other tests can rely on Agentflow execution.
 */
describe('Simple Agentflow Execution', () => {
    const flowIds: string[] = []

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    /**
     * Creates a simple Start -> DirectReply agentflow
     */
    async function createSimpleAgentflow(name: string, replyMessage: string): Promise<string> {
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
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 400, y: 100 },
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
                        inputs: { directReplyMessage: replyMessage }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-reply'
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

    describe('Basic Execution', () => {
        it('should execute Start -> DirectReply and return text', async () => {
            const replyMessage = 'Echo: {{question}}'
            const flowId = await createSimpleAgentflow('E2E - Simple Agentflow', replyMessage)

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello World',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body).toBeDefined()
            expect(Object.keys(response.body).length).toBeGreaterThan(0)

            // Verify response structure
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Echo: Hello World')
            expect(response.body.chatId).toBeDefined()
            expect(response.body.sessionId).toBeDefined()
        })

        it('should return agentFlowExecutedData with all nodes', async () => {
            const flowId = await createSimpleAgentflow('E2E - Agentflow ExecutedData', 'Test response')

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.agentFlowExecutedData).toBeDefined()
            expect(Array.isArray(response.body.agentFlowExecutedData)).toBe(true)

            // Should have 2 nodes: Start and DirectReply
            expect(response.body.agentFlowExecutedData.length).toBe(2)

            // Verify Start node
            const startNode = response.body.agentFlowExecutedData.find(
                (n: any) => n.nodeId === 'startAgentflow_0'
            )
            expect(startNode).toBeDefined()
            expect(startNode.status).toBe('FINISHED')

            // Verify DirectReply node
            const replyNode = response.body.agentFlowExecutedData.find(
                (n: any) => n.nodeId === 'directReplyAgentflow_0'
            )
            expect(replyNode).toBeDefined()
            expect(replyNode.status).toBe('FINISHED')
        })
    })

    describe('State Variables', () => {
        it('should interpolate {{question}} variable in DirectReply', async () => {
            const flowId = await createSimpleAgentflow('E2E - Variable Interpolation', 'You said: {{question}}')

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Testing variables',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBe('You said: Testing variables')
        })
    })
})
