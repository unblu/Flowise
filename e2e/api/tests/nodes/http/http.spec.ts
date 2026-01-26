import { authPost, authDelete } from '../../../helpers/auth'
import { getHttpBinMockUrl } from '../../../helpers/httpbin'
import {
    createDialogBotStartNode,
    createHTTPNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for HTTP node.
 *
 * Tests the HTTP request node with different methods,
 * headers, query params, and body types.
 *
 * Uses a local HTTPBin mock server instead of httpbin.org for stability.
 *
 * @see packages/components/nodes/agentflow/HTTP/HTTP.ts
 */
describe('HTTP Node', () => {
    const flowIds: string[] = []
    let httpBinUrl: string

    beforeAll(() => {
        // Get the local HTTPBin mock server URL (started by global-setup)
        httpBinUrl = getHttpBinMockUrl()
        console.log(`Using HTTPBin mock at: ${httpBinUrl}`)
    })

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
    // GET Requests
    // =========================================================================

    describe('GET Requests', () => {
        it('should make a GET request and return JSON response', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'GET',
                        url: `${httpBinUrl}/get`,
                        responseType: 'json'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'HTTP request completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP GET', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Make HTTP request',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should make a GET request with query parameters', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'GET',
                        url: `${httpBinUrl}/get`,
                        queryParams: [
                            { key: 'param1', value: 'value1' },
                            { key: 'param2', value: 'value2' }
                        ],
                        responseType: 'json'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Request with params completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP GET with Params', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Make request with params',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // POST Requests
    // =========================================================================

    describe('POST Requests', () => {
        it('should make a POST request with JSON body', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'POST',
                        url: `${httpBinUrl}/post`,
                        bodyType: 'json',
                        body: JSON.stringify({ message: 'Hello from E2E test' }),
                        responseType: 'json'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'POST request completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP POST JSON', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Post data',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Headers
    // =========================================================================

    describe('Headers', () => {
        it('should include custom headers in request', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'GET',
                        url: `${httpBinUrl}/headers`,
                        headers: [
                            { key: 'X-Custom-Header', value: 'test-value' }
                        ],
                        responseType: 'json'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Headers sent'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP with Headers', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Send headers',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Response Types
    // =========================================================================

    describe('Response Types', () => {
        it('should handle text response type', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'GET',
                        url: `${httpBinUrl}/html`,
                        responseType: 'text'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Text response received'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP Text Response', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Get text',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // Variable Substitution
    // =========================================================================

    describe('Variable Substitution', () => {
        it('should substitute variables in URL', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'endpoint', value: 'get' }
                        ]
                    }),
                    createHTTPNode('http_0', { x: 350, y: 100 }, {
                        method: 'GET',
                        url: `${httpBinUrl}/{{$flow.state.endpoint}}`,
                        responseType: 'json'
                    }),
                    createTextMessageNode('textMessage_0', { x: 600, y: 100 }, {
                        text: 'Dynamic URL request completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'http_0', 'edge-1'),
                    createEdge('http_0', 'http_0-output-httpAgentflow', 'textMessage_0', 'edge-2')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - HTTP Dynamic URL', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Dynamic request',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })
})
