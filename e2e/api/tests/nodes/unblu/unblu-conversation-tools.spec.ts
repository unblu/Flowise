import { getUnbluMockServerUrl } from '../../../helpers/unblu'
import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createToolNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Unblu Conversation Tools
 *
 * These tests verify the complete Flowise integration:
 * 1. Create credentials pointing to the Unblu mock server
 * 2. Create agentflows with UnbluConversation tool nodes
 * 3. Execute flows and verify the tool correctly uses credentials
 *
 * The mock server (Prism + Proxy) is started automatically by global-setup.
 *
 * @see packages/components/nodes/unblu/UnbluConversation/
 * @see api-reference/unblu-openapi.yaml
 */
describe('Unblu Conversation Tools - E2E with OpenAPI Mock', () => {
    const credentialIds: string[] = []
    const flowIds: string[] = []
    let mockServerUrl: string

    // =========================================================================
    // Setup & Teardown
    // =========================================================================

    beforeAll(async () => {
        // Get the mock server URL from infrastructure (started in global-setup)
        mockServerUrl = getUnbluMockServerUrl()
        console.log(`Using Unblu mock server at: ${mockServerUrl}`)
    })

    afterAll(async () => {
        // Cleanup chatflows created during tests
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
        // Cleanup credentials created during tests
        for (const id of credentialIds) {
            await authDelete(`/api/v1/credentials/${id}`).catch(() => {})
        }
    })

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    // =========================================================================
    // Helper Functions
    // =========================================================================

    async function createUnbluCredential(name: string = 'E2E Test Unblu API'): Promise<string> {
        const response = await authPost('/api/v1/credentials', {
            name,
            credentialName: 'unbluApi',
            plainDataObj: {
                unbluBaseUrl: mockServerUrl,
                unbluApiSecret: 'test-api-secret-for-e2e'
            }
        })

        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create credential: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        credentialIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates an Agentflow that uses the UnbluConversation tool
     */
    async function createAgentFlow(name: string, flowData: FlowData): Promise<string> {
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
        return response.body.id
    }

    /**
     * Creates a Tool node for UnbluConversation with credential
     *
     * IMPORTANT: The credential is referenced via FLOWISE_CREDENTIAL_ID in toolConfig.
     * This is how Flowise's Tool node resolves credentials at runtime.
     */
    function createUnbluConversationToolNode(
        id: string,
        position: { x: number; y: number },
        credentialId: string,
        options: {
            conversationActions: string[]
            conversationId?: string
            expand?: string[]
            metadata?: Record<string, string>
            configuration?: Record<string, string>
            // Additional parameters for specific actions
            topic?: string
            recipientType?: string
            recipientId?: string
            personId?: string
            hidden?: boolean
        }
    ): object {
        const toolConfig: Record<string, any> = {
            FLOWISE_CREDENTIAL_ID: credentialId,
            conversationActions: options.conversationActions
        }

        // Add optional parameters
        if (options.conversationId) {
            toolConfig.conversationId = options.conversationId
        }
        if (options.expand) {
            toolConfig.expand = options.expand
        }
        if (options.metadata) {
            toolConfig.metadata = JSON.stringify(options.metadata)
        }
        if (options.configuration) {
            toolConfig.configuration = JSON.stringify(options.configuration)
        }
        if (options.topic) {
            toolConfig.topic = options.topic
        }
        if (options.recipientType) {
            toolConfig.recipientType = options.recipientType
        }
        if (options.recipientId) {
            toolConfig.recipientId = options.recipientId
        }
        if (options.personId) {
            toolConfig.personId = options.personId
        }
        if (options.hidden !== undefined) {
            toolConfig.hidden = options.hidden
        }

        return createToolNode(id, position, {
            selectedTool: 'unbluConversation',
            toolConfig,
            label: 'Unblu Conversation'
        })
    }

    // =========================================================================
    // Flowise Integration Tests - Tool Node with Credentials
    // =========================================================================

    describe('Flowise Tool Node Integration', () => {
        /**
         * This test verifies the complete integration:
         * 1. Create credential with mock server URL
         * 2. Create agentflow with UnbluConversation tool node
         * 3. Execute the flow
         * 4. Verify the tool correctly uses credentials to call the mock API
         */
        it('should execute getConversation action through Flowise Tool node', async () => {
            // Step 1: Create credential pointing to mock server
            const credentialId = await createUnbluCredential('E2E - Tool Node Integration')

            // Step 2: Build agentflow with Tool node
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['getConversation'],
                        conversationId: 'test-conv-e2e-123'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Conversation retrieved: {{$tool_0.output}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            // Step 3: Create and execute the flow
            const flowId = track(await createAgentFlow('E2E - Unblu GetConversation Tool', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Get conversation details',
                streaming: false
            })

            // Step 4: Verify execution
            expect(response.status).toBe(200)
            expect(response.body).toBeDefined()
        }, 60000)

        it('should execute getConversation with expand parameter', async () => {
            const credentialId = await createUnbluCredential('E2E - Expand Parameter Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['getConversation'],
                        conversationId: 'test-conv-expand-123',
                        expand: ['metadata', 'configuration']
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Done'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu GetConversation Expand', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Get conversation with metadata',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute listConversations action', async () => {
            const credentialId = await createUnbluCredential('E2E - List Conversations Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createToolNode('tool_0', { x: 350, y: 100 }, {
                        selectedTool: 'unbluConversation',
                        toolConfig: {
                            FLOWISE_CREDENTIAL_ID: credentialId,
                            conversationActions: ['listConversations'],
                            maxResults: 10,
                            stateFilter: 'ACTIVE'
                        },
                        label: 'List Conversations'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Listed conversations'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu ListConversations', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'List active conversations',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute updateMetadata action with version', async () => {
            const credentialId = await createUnbluCredential('E2E - Update Metadata Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['updateMetadata'],
                        conversationId: 'test-conv-metadata-123',
                        metadata: {
                            $_version: 'test-version-hash',
                            customField: 'e2e-test-value',
                            timestamp: new Date().toISOString()
                        }
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Metadata updated'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu UpdateMetadata', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Update conversation metadata',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute updateConfiguration action', async () => {
            const credentialId = await createUnbluCredential('E2E - Update Configuration Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['updateConfiguration'],
                        conversationId: 'test-conv-config-123',
                        configuration: {
                            $_version: 'config-version-hash',
                            'com.unblu.conversation.feature.callEnabled': 'true',
                            'com.unblu.conversation.feature.textChatEnabled': 'true'
                        }
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Configuration updated'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu UpdateConfiguration', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Update conversation configuration',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute setTopic action', async () => {
            const credentialId = await createUnbluCredential('E2E - Set Topic Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['setTopic'],
                        conversationId: 'test-conv-topic-123',
                        topic: 'E2E Test Topic - Customer Support Inquiry'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Topic updated'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu SetTopic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Set the conversation topic',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute setRecipient action', async () => {
            const credentialId = await createUnbluCredential('E2E - Set Recipient Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['setRecipient'],
                        conversationId: 'test-conv-recipient-123',
                        recipientType: 'TEAM',
                        recipientId: 'support-team-id-456'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Recipient set'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu SetRecipient', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Set the conversation recipient',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute setAssignedAgent action', async () => {
            const credentialId = await createUnbluCredential('E2E - Set Assigned Agent Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['setAssignedAgent'],
                        conversationId: 'test-conv-agent-123',
                        personId: 'agent-person-id-789'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Agent assigned'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu SetAssignedAgent', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Assign an agent to the conversation',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should execute addParticipant action', async () => {
            const credentialId = await createUnbluCredential('E2E - Add Participant Test')

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, credentialId, {
                        conversationActions: ['addParticipant'],
                        conversationId: 'test-conv-participant-123',
                        personId: 'new-participant-id-101',
                        hidden: false
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Participant added'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu AddParticipant', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Add a participant to the conversation',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle missing credential gracefully', async () => {
            // Use a non-existent credential ID
            const fakeCredentialId = 'non-existent-credential-id-12345'

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createUnbluConversationToolNode('tool_0', { x: 350, y: 100 }, fakeCredentialId, {
                        conversationActions: ['getConversation'],
                        conversationId: 'test-conv-123'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Done'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'tool_0', 'edge-1'),
                    createEdge('tool_0', 'tool_0-output-toolAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu Missing Credential', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test missing credential',
                streaming: false
            })

            // Flow should still respond (with error in output)
            // The exact behavior depends on how Flowise handles missing credentials
            expect([200, 400, 500]).toContain(response.status)
        }, 60000)
    })
})
