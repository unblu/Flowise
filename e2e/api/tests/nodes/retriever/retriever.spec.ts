import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createRetrieverNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for Retriever node.
 *
 * Tests the Retriever node that fetches documents from
 * vector databases and document stores.
 *
 * Note: These tests require a document store to be set up in advance.
 * Some tests may be skipped if no document store is available.
 *
 * @see packages/components/nodes/agentflow/Retriever/Retriever.ts
 */
describe('Retriever Node', () => {
    const flowIds: string[] = []
    let testDocumentStoreId: string | null = null

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    beforeAll(async () => {
        // Try to find an existing document store for testing
        try {
            const response = await authPost('/api/v1/document-store/stores', {})
            if (response.status === 200 && response.body && response.body.length > 0) {
                testDocumentStoreId = response.body[0].id
            }
        } catch {
            // No document store available
        }
    })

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
    // Basic Retrieval
    // =========================================================================

    describe('Basic Retrieval', () => {
        it('should create retriever node with document store reference', async () => {
            // Skip if no document store is available
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [{ documentStore: testDocumentStoreId }],
                        query: '{{question}}',
                        outputFormat: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Retrieved documents: {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever Basic', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'What is the capital of France?',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Output Formats
    // =========================================================================

    describe('Output Formats', () => {
        it('should support text output format', async () => {
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [{ documentStore: testDocumentStoreId }],
                        query: '{{question}}',
                        outputFormat: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Text output: {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever Text Format', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test query',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should support textWithMetadata output format', async () => {
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [{ documentStore: testDocumentStoreId }],
                        query: '{{question}}',
                        outputFormat: 'textWithMetadata'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Text with metadata: {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever Metadata Format', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test query with metadata',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Query from Flow State
    // =========================================================================

    describe('Query from Flow State', () => {
        it('should use flow state variable as query', async () => {
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'searchQuery', value: 'default search' }
                        ]
                    }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [{ documentStore: testDocumentStoreId }],
                        query: '{{$flow.state.searchQuery}}',
                        outputFormat: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Results for "{{$flow.state.searchQuery}}": {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever State Query', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Search',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should work with overrideConfig.startState for search query', async () => {
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'searchTopic', value: 'general' }
                        ]
                    }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [{ documentStore: testDocumentStoreId }],
                        query: 'Find information about {{$flow.state.searchTopic}}',
                        outputFormat: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Search results: {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever Override Query', flowData))

            // Override the search topic
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Search with override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        searchTopic: 'artificial intelligence'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Multiple Document Stores
    // =========================================================================

    describe('Multiple Document Stores', () => {
        it('should support querying multiple document stores', async () => {
            if (!testDocumentStoreId) {
                console.log('Skipping test: No document store available')
                return
            }

            // Note: This test uses the same store twice to test the multi-store capability
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createRetrieverNode('retriever_0', { x: 350, y: 100 }, {
                        documentStores: [
                            { documentStore: testDocumentStoreId },
                            { documentStore: testDocumentStoreId }
                        ],
                        query: '{{question}}',
                        outputFormat: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Multi-store results: {{retriever_0}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'retriever_0', 'edge-1'),
                    createEdge('retriever_0', 'retriever_0-output-retrieverAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Retriever Multi Store', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Multi-store query',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
