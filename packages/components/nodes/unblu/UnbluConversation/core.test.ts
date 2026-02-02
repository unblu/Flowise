import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest'
import { createUnbluConversationTools } from './core'
import { initOpenApiValidator, validateToolRequest, validateEndpointUrl } from '../test-utils/openapi-validator'

// Mock secureFetch
vi.mock('../../../src/httpSecurity', () => ({
    secureFetch: vi.fn()
}))

import { secureFetch } from '../../../src/httpSecurity'

const mockSecureFetch = secureFetch as ReturnType<typeof vi.fn>

describe('UnbluConversation Tools', () => {
    const baseConfig = {
        apiSecret: 'test-api-secret',
        baseUrl: 'https://unblu.example.com/app',
        defaultParams: {}
    }

    beforeEach(() => {
        vi.clearAllMocks()
    })

    afterEach(() => {
        vi.resetAllMocks()
    })

    // =========================================================================
    // Factory Function Tests
    // =========================================================================

    describe('createUnbluConversationTools', () => {
        it('should return empty array when no actions specified', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: []
            })
            expect(tools).toHaveLength(0)
        })

        it('should create getConversation tool when action is specified', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('get_unblu_conversation')
        })

        it('should create updateMetadata tool when action is specified', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('update_unblu_conversation_metadata')
        })

        it('should create updateConfiguration tool when action is specified', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('update_unblu_conversation_configuration')
        })

        it('should create multiple tools when multiple actions specified', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation', 'updateMetadata', 'updateConfiguration']
            })
            expect(tools).toHaveLength(3)
            expect(tools.map((t) => t.name)).toContain('get_unblu_conversation')
            expect(tools.map((t) => t.name)).toContain('update_unblu_conversation_metadata')
            expect(tools.map((t) => t.name)).toContain('update_unblu_conversation_configuration')
        })

        it('should create all conversation tools when all actions specified', () => {
            const allActions = [
                'createConversation',
                'getConversation',
                'listConversations',
                'endConversation',
                'addParticipant',
                'setAssignedAgent',
                'setTopic',
                'sendBotMessage',
                'setRecipient',
                'updateMetadata',
                'updateConfiguration'
            ]
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: allActions
            })
            expect(tools).toHaveLength(11)
        })
    })

    // =========================================================================
    // GetConversation Tool Tests
    // =========================================================================

    describe('GetConversationTool', () => {
        it('should make GET request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123', state: 'ACTIVE' })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            await tool._call({ conversationId: 'conv-123' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/conversations/conv-123/read',
                expect.objectContaining({
                    method: 'GET',
                    headers: expect.objectContaining({
                        Authorization: 'Bearer test-api-secret'
                    })
                })
            )
        })

        it('should include expand parameter in URL when specified', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123', metadata: { $_version: 'v1' } })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            await tool._call({ conversationId: 'conv-123', expand: ['metadata'] })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('expand=metadata'),
                expect.any(Object)
            )
        })

        it('should include multiple expand parameters', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123' })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            await tool._call({ conversationId: 'conv-123', expand: ['metadata', 'configuration'] })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            expect(calledUrl).toContain('expand=')
            expect(calledUrl).toMatch(/metadata.*configuration|configuration.*metadata/)
        })

        it('should return error when conversationId is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            const result = await tool._call({})

            expect(result).toContain('Error')
            expect(result).toContain('Conversation ID is required')
            expect(mockSecureFetch).not.toHaveBeenCalled()
        })

        it('should use defaultParams when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'default-conv' })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation'],
                defaultParams: { conversationId: 'default-conv' }
            })
            const tool = tools[0]

            await tool._call({})

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('default-conv'),
                expect.any(Object)
            )
        })
    })

    // =========================================================================
    // UpdateMetadata Tool Tests
    // =========================================================================

    describe('UpdateMetadataTool', () => {
        it('should make POST request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123', metadata: { $_version: 'v2' } })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            await tool._call({
                conversationId: 'conv-123',
                metadata: { $_version: 'v1', customKey: 'customValue' }
            })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/conversations/conv-123/updateMetadata',
                expect.objectContaining({
                    method: 'POST',
                    headers: expect.objectContaining({
                        Authorization: 'Bearer test-api-secret',
                        'Content-Type': 'application/json'
                    }),
                    body: JSON.stringify({ $_version: 'v1', customKey: 'customValue' })
                })
            )
        })

        it('should return error when conversationId is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            const result = await tool._call({ metadata: { $_version: 'v1' } })

            expect(result).toContain('Error')
            expect(result).toContain('Conversation ID is required')
        })

        it('should return error when metadata is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            const result = await tool._call({ conversationId: 'conv-123' })

            expect(result).toContain('Error')
            expect(result).toContain('Metadata object is required')
        })

        it('should return error when $_version is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            const result = await tool._call({
                conversationId: 'conv-123',
                metadata: { customKey: 'value' }
            })

            expect(result).toContain('Error')
            expect(result).toContain('$_version')
        })

        it('should parse metadata from JSON string', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123' })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            await tool._call({
                conversationId: 'conv-123',
                metadata: JSON.stringify({ $_version: 'v1', key: 'value' })
            })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    body: JSON.stringify({ $_version: 'v1', key: 'value' })
                })
            )
        })

        it('should return error for invalid JSON string', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            const tool = tools[0]

            const result = await tool._call({
                conversationId: 'conv-123',
                metadata: 'invalid-json'
            })

            expect(result).toContain('Error')
            expect(result).toContain('valid JSON')
        })
    })

    // =========================================================================
    // UpdateConfiguration Tool Tests
    // =========================================================================

    describe('UpdateConfigurationTool', () => {
        it('should make POST request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123', configuration: { $_version: 'v2' } })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            const tool = tools[0]

            await tool._call({
                conversationId: 'conv-123',
                configuration: {
                    $_version: 'v1',
                    'com.unblu.conversation.feature.callEnabled': 'true'
                }
            })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/conversations/conv-123/updateConfiguration',
                expect.objectContaining({
                    method: 'POST',
                    body: JSON.stringify({
                        $_version: 'v1',
                        'com.unblu.conversation.feature.callEnabled': 'true'
                    })
                })
            )
        })

        it('should return error when conversationId is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            const tool = tools[0]

            const result = await tool._call({ configuration: { $_version: 'v1' } })

            expect(result).toContain('Error')
            expect(result).toContain('Conversation ID is required')
        })

        it('should return error when configuration is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            const tool = tools[0]

            const result = await tool._call({ conversationId: 'conv-123' })

            expect(result).toContain('Error')
            expect(result).toContain('Configuration object is required')
        })

        it('should return error when $_version is missing', async () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            const tool = tools[0]

            const result = await tool._call({
                conversationId: 'conv-123',
                configuration: { 'com.unblu.test': 'value' }
            })

            expect(result).toContain('Error')
            expect(result).toContain('$_version')
        })

        it('should parse configuration from JSON string', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'conv-123' })
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            const tool = tools[0]

            await tool._call({
                conversationId: 'conv-123',
                configuration: JSON.stringify({ $_version: 'v1', 'com.unblu.test': 'true' })
            })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    body: JSON.stringify({ $_version: 'v1', 'com.unblu.test': 'true' })
                })
            )
        })
    })

    // =========================================================================
    // Error Handling Tests
    // =========================================================================

    describe('Error Handling', () => {
        it('should handle API errors gracefully', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: false,
                status: 404,
                statusText: 'Not Found',
                text: async () => 'Conversation not found'
            })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            const result = await tool._call({ conversationId: 'non-existent' })

            expect(result).toContain('Error')
            expect(result).toContain('404')
        })

        it('should handle network errors gracefully', async () => {
            mockSecureFetch.mockRejectedValueOnce(new Error('Network error'))

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            const tool = tools[0]

            const result = await tool._call({ conversationId: 'conv-123' })

            expect(result).toContain('Error')
            expect(result).toContain('Network error')
        })
    })

    // =========================================================================
    // Tool Description Tests
    // =========================================================================

    describe('Tool Descriptions', () => {
        it('should have descriptive name for getConversation', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['getConversation']
            })
            expect(tools[0].description).toContain('conversation')
            expect(tools[0].description).toContain('expand')
        })

        it('should have descriptive name for updateMetadata', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateMetadata']
            })
            expect(tools[0].description).toContain('metadata')
            expect(tools[0].description).toContain('$_version')
        })

        it('should have descriptive name for updateConfiguration', () => {
            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['updateConfiguration']
            })
            expect(tools[0].description).toContain('configuration')
            expect(tools[0].description).toContain('$_version')
        })
    })

    // =========================================================================
    // OpenAPI Schema Compliance Tests
    // =========================================================================
    // These tests validate that the request bodies generated by our tools
    // match the Unblu OpenAPI specification exactly.

    describe('OpenAPI Schema Compliance', () => {
        beforeAll(async () => {
            await initOpenApiValidator()
        })

        it('should send OpenAPI-compliant body for setTopic', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['setTopic']
            })
            await tools[0]._call({ conversationId: 'conv-123', topic: 'Test topic' })

            // Extract the URL and body that was actually sent
            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)

            // Validate endpoint URL and body against OpenAPI schema
            const urlResult = validateEndpointUrl('setTopic', calledUrl)
            const bodyResult = await validateToolRequest('setTopic', sentBody)
            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)

            // Also verify the structure directly
            expect(sentBody).toEqual({ topic: 'Test topic' })
        })

        it('should send OpenAPI-compliant body for setAssignedAgent', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['setAssignedAgent']
            })
            await tools[0]._call({ conversationId: 'conv-123', personId: 'person-456' })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const urlResult = validateEndpointUrl('setAssignedAgent', calledUrl)
            const bodyResult = await validateToolRequest('setAssignedAgent', sentBody)

            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(sentBody).toEqual({ personId: 'person-456' })
        })

        it('should send OpenAPI-compliant body for addParticipant', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['addParticipant']
            })
            await tools[0]._call({ conversationId: 'conv-123', personId: 'person-456', hidden: true })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const urlResult = validateEndpointUrl('addParticipant', calledUrl)
            const bodyResult = await validateToolRequest('addParticipant', sentBody)

            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(sentBody).toHaveProperty('personId', 'person-456')
            expect(sentBody).toHaveProperty('hidden', true)
        })

        it('should send OpenAPI-compliant body for createConversation', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['createConversation']
            })
            await tools[0]._call({ conversationTemplateId: 'template-123' })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const urlResult = validateEndpointUrl('createConversation', calledUrl)
            const bodyResult = await validateToolRequest('createConversation', sentBody)

            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'ConversationCreationData')
        })

        it('should send OpenAPI-compliant body for listConversations', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['listConversations']
            })
            await tools[0]._call({ maxResults: 25, stateFilter: 'ACTIVE' })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const urlResult = validateEndpointUrl('listConversations', calledUrl)
            const bodyResult = await validateToolRequest('listConversations', sentBody)

            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'ConversationQuery')
        })

        it('should send OpenAPI-compliant body for setRecipient', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['setRecipient']
            })
            await tools[0]._call({
                conversationId: 'conv-123',
                recipientType: 'PERSON',
                recipientId: 'person-456'
            })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const urlResult = validateEndpointUrl('setRecipient', calledUrl)
            const bodyResult = await validateToolRequest('setRecipient', sentBody)

            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'PersonData')
            expect(sentBody).toHaveProperty('id', 'person-456')
        })

        it('should send OpenAPI-compliant body for sendBotMessage', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluConversationTools({
                ...baseConfig,
                actions: ['sendBotMessage']
            })
            await tools[0]._call({
                conversationId: 'conv-123',
                senderPersonId: 'bot-456',
                text: 'Hello from bot'
            })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const bodyResult = await validateToolRequest('sendBotMessage', sentBody)
            const urlResult = validateEndpointUrl('sendBotMessage', calledUrl)

            expect(bodyResult.errors).toEqual([])
            expect(bodyResult.valid).toBe(true)
            expect(urlResult.errors).toEqual([])
            expect(urlResult.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'BotPostMessage')
        })
    })
})
