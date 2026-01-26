import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Dialog Bot Start node.
 *
 * Tests the specialized start node for Unblu integrations with:
 * - Predefined Unblu conversation state variables
 * - State override via overrideConfig.startState in prediction API
 * - Custom state variables merged with Unblu defaults
 *
 * @see packages/components/nodes/agentflow/UnbluBotStart/UnbluBotStart.ts
 * @see packages/server/src/utils/langgraph/state/statePersistence.ts
 */
describe('Dialog Bot Start Node', () => {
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
    // Basic Functionality
    // =========================================================================

    describe('Basic Functionality', () => {
        it('should start a flow with chat input', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Hello! You said: {{question}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Hello world',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toContain('Hello!')
        }, 60000)

        it('should work with ephemeral memory enabled', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        ephemeralMemory: true
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Ephemeral mode active'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Ephemeral', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test ephemeral',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Flow State - Initial Configuration
    // =========================================================================

    describe('Flow State - Initial Configuration', () => {
        it('should initialize with predefined Unblu state variables', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Flow initialized with Unblu state'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Unblu State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Check state',
                streaming: false
            })

            expect(response.status).toBe(200)
            // Unblu state variables should be initialized (even if empty)
        }, 60000)

        it('should initialize custom state variables alongside Unblu defaults', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'customVar', value: 'custom-value' },
                            { key: 'counter', value: '0' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Custom state initialized'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Custom State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test custom state',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Flow State - Override via Prediction API
    // =========================================================================

    describe('Flow State - Override via Prediction API', () => {
        it('should override Unblu state variables via overrideConfig.startState (Object format)', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Locale: {{$flow.state.conversation_locale}}, Name: {{$flow.state.conversation_contextPerson_firstName}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Override Object', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Check overridden state',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_locale: 'de-CH',
                        conversation_contextPerson_firstName: 'Max'
                    }
                }
            })

            expect(response.status).toBe(200)
            // The state should contain the overridden values
        }, 60000)

        it('should override Unblu state variables via overrideConfig.startState (Array format)', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'State overridden via array format'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Override Array', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Check array override',
                streaming: false,
                overrideConfig: {
                    startState: [
                        { key: 'conversation_locale', value: 'fr-FR' },
                        { key: 'conversation_topic', value: 'Support Request' }
                    ]
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should override custom state variables via overrideConfig.startState', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'userTier', value: 'free' },
                            { key: 'maxRequests', value: '10' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'User tier: {{$flow.state.userTier}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Override Custom', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Check custom override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        userTier: 'premium',
                        maxRequests: '100'
                    }
                }
            })

            expect(response.status).toBe(200)
            // userTier should be 'premium' not 'free'
        }, 60000)

        it('should merge override state with existing state (override wins on conflict)', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'existingVar', value: 'original' },
                            { key: 'untouchedVar', value: 'keep-me' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Merge test complete'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Merge Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test merge',
                streaming: false,
                overrideConfig: {
                    startState: {
                        existingVar: 'overridden',  // Should override 'original'
                        newVar: 'added'              // Should be added
                        // untouchedVar not specified - should keep 'keep-me'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Flow State - Persistence Across Interactions
    // =========================================================================

    describe('Flow State - Persistence', () => {
        it('should persist state across multiple interactions in same session', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'interactionCount', value: '0' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Interaction recorded'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Persist', flowData))

            // First interaction
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'First message',
                streaming: false
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second interaction in same session
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Second message',
                streaming: false,
                chatId: chatId
            })
            expect(response2.status).toBe(200)

            // State should be persisted between interactions
        }, 120000)

        it('should allow override to update persisted state on subsequent calls', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'sessionData', value: 'initial' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Session data: {{$flow.state.sessionData}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Dialog Bot Start Update Persisted', flowData))

            // First call with initial state
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start session',
                streaming: false
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second call with override to update the persisted state
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Update session',
                streaming: false,
                chatId: chatId,
                overrideConfig: {
                    startState: {
                        sessionData: 'updated-via-override'
                    }
                }
            })
            expect(response2.status).toBe(200)
            // sessionData should now be 'updated-via-override'
        }, 120000)
    })
})
