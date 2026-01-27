import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest'
import { createUnbluAgentTools } from './core'
import { initOpenApiValidator, validateToolRequest } from '../test-utils/openapi-validator'

// Mock secureFetch
vi.mock('../../../src/httpSecurity', () => ({
    secureFetch: vi.fn()
}))

import { secureFetch } from '../../../src/httpSecurity'

const mockSecureFetch = secureFetch as ReturnType<typeof vi.fn>

describe('UnbluAgent Tools', () => {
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

    describe('createUnbluAgentTools', () => {
        it('should return empty array when no actions specified', () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: []
            })
            expect(tools).toHaveLength(0)
        })

        it('should create getUser tool when action is specified', () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUser']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('get_unblu_user')
        })

        it('should create getUserByUsername tool when action is specified', () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUserByUsername']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('get_unblu_user_by_username')
        })

        it('should create listUsers tool when action is specified', () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['listUsers']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('list_unblu_users')
        })

        it('should create all tools when all actions specified', () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUser', 'getUserByUsername', 'listUsers', 'addPersonLabels']
            })
            expect(tools).toHaveLength(4)
        })
    })

    // =========================================================================
    // GetUser Tool Tests
    // =========================================================================

    describe('GetUserTool', () => {
        it('should make GET request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'user-123', username: 'testuser' })
            })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUser']
            })
            const tool = tools[0]

            await tool._call({ userId: 'user-123' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/users/user-123/read',
                expect.objectContaining({
                    method: 'GET',
                    headers: expect.objectContaining({
                        Authorization: 'Bearer test-api-secret'
                    })
                })
            )
        })

        it('should return error when userId is missing', async () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUser']
            })
            const tool = tools[0]

            const result = await tool._call({})

            expect(result).toContain('Error')
            expect(result).toContain('User ID is required')
            expect(mockSecureFetch).not.toHaveBeenCalled()
        })
    })

    // =========================================================================
    // GetUserByUsername Tool Tests
    // =========================================================================

    describe('GetUserByUsernameTool', () => {
        it('should make GET request with username query parameter', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'user-123', username: 'testuser' })
            })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUserByUsername']
            })
            const tool = tools[0]

            await tool._call({ username: 'testuser' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('username=testuser'),
                expect.any(Object)
            )
        })

        it('should return error when username is missing', async () => {
            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['getUserByUsername']
            })
            const tool = tools[0]

            const result = await tool._call({})

            expect(result).toContain('Error')
            expect(result).toContain('Username is required')
        })
    })

    // =========================================================================
    // ListUsers Tool Tests
    // =========================================================================

    describe('ListUsersTool', () => {
        it('should make POST request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ items: [] })
            })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['listUsers']
            })
            const tool = tools[0]

            await tool._call({})

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/users/search',
                expect.objectContaining({
                    method: 'POST',
                    headers: expect.objectContaining({
                        'Content-Type': 'application/json'
                    })
                })
            )
        })

        it('should include teamId filter when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ items: [] })
            })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['listUsers']
            })
            const tool = tools[0]

            await tool._call({ teamId: 'team-123' })

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            expect(sentBody.searchFilters).toBeDefined()
            expect(sentBody.searchFilters[0]).toHaveProperty('$_type', 'TeamIdUserSearchFilter')
        })
    })

    // =========================================================================
    // OpenAPI Schema Compliance Tests
    // =========================================================================

    describe('OpenAPI Schema Compliance', () => {
        beforeAll(async () => {
            await initOpenApiValidator()
        })

        it('should send OpenAPI-compliant body for listUsers without filters', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['listUsers']
            })
            await tools[0]._call({})

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const result = await validateToolRequest('listUsers', sentBody)

            expect(result.errors).toEqual([])
            expect(result.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'UserQuery')
        })

        it('should send OpenAPI-compliant body for listUsers with teamId filter', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluAgentTools({
                ...baseConfig,
                actions: ['listUsers']
            })
            await tools[0]._call({ teamId: 'team-123' })

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const result = await validateToolRequest('listUsers', sentBody)

            expect(result.errors).toEqual([])
            expect(result.valid).toBe(true)
            expect(sentBody.searchFilters[0].operator).toHaveProperty('$_type', 'EqualsIdOperator')
            expect(sentBody.searchFilters[0].operator).toHaveProperty('type', 'EQUALS')
        })
    })
})
