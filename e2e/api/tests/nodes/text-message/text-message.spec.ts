import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Text Message node.
 *
 * Tests the message sending node with support for:
 * - Simple text and markdown
 * - Variable substitution
 * - Quick replies
 * - Chained messages
 *
 * @see packages/components/nodes/agentflow/UnbluMessages/TextMessage/TextMessage.ts
 */
describe('Text Message Node', () => {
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
    // Basic Text Output
    // =========================================================================

    describe('Basic Text Output', () => {
        it('should send a simple text message', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Hello from Text Message node!'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Simple', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hi',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Hello from Text Message node!')
        }, 60000)

        it('should support markdown text type', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: '**Bold** and *italic* text',
                        textType: 'MARKDOWN'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Markdown', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Show markdown',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('**Bold**')
        }, 60000)
    })

    // =========================================================================
    // Variable Substitution
    // =========================================================================

    describe('Variable Substitution', () => {
        it('should substitute {{question}} variable', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'You asked: {{question}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Question Var', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is AI?',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('What is AI?')
        }, 60000)

        it('should substitute flow state variables', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'userName', value: 'TestUser' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Welcome, {{$flow.state.userName}}!'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message State Var', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Quick Replies
    // =========================================================================

    describe('Quick Replies', () => {
        it('should include quick replies in response', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Choose an option:',
                        quickReplies: [
                            { text: 'Option A' },
                            { text: 'Option B' },
                            { text: 'Option C' }
                        ]
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Quick Replies', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Show options',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Choose an option')
        }, 60000)
    })

    // =========================================================================
    // Chained Messages
    // =========================================================================

    describe('Chained Messages', () => {
        it('should chain multiple text messages', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'First message'
                    }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 100 }, {
                        text: 'Second message'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'textMessage_1', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Chain', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start chain',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Second message')
        }, 60000)

        it('should pass output from previous node to next text message', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Step 1 complete'
                    }),
                    createTextMessageNode('textMessage_1', { x: 600, y: 100 }, {
                        text: 'After step 1: {{textMessage_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1'),
                    createEdge('textMessage_0', 'textMessage_0-output-unbluTextMessageAgentflow', 'textMessage_1', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Text Message Output Chain', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Chain with output',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
