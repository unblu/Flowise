import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest'
import { createUnbluNamedAreaTools } from './core'
import { initOpenApiValidator, validateToolRequest } from '../test-utils/openapi-validator'

// Mock secureFetch
vi.mock('../../../src/httpSecurity', () => ({
    secureFetch: vi.fn()
}))

import { secureFetch } from '../../../src/httpSecurity'

const mockSecureFetch = secureFetch as ReturnType<typeof vi.fn>

describe('UnbluNamedArea Tools', () => {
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

    describe('createUnbluNamedAreaTools', () => {
        it('should return empty array when no actions specified', () => {
            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: []
            })
            expect(tools).toHaveLength(0)
        })

        it('should create readNamedArea tool when action is specified', () => {
            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['readNamedArea']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('read_unblu_named_area')
        })

        it('should create searchNamedAreas tool when action is specified', () => {
            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('search_unblu_named_areas')
        })

        it('should create all tools when all actions specified', () => {
            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['readNamedArea', 'searchNamedAreas']
            })
            expect(tools).toHaveLength(2)
        })
    })

    // =========================================================================
    // ReadNamedArea Tool Tests
    // =========================================================================

    describe('ReadNamedAreaTool', () => {
        it('should make GET request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ id: 'area-123', name: 'Test Area' })
            })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['readNamedArea']
            })
            const tool = tools[0]

            await tool._call({ namedAreaId: 'area-123' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/namedareas/area-123/read',
                expect.objectContaining({
                    method: 'GET',
                    headers: expect.objectContaining({
                        Authorization: 'Bearer test-api-secret'
                    })
                })
            )
        })

        it('should return error when namedAreaId is missing', async () => {
            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['readNamedArea']
            })
            const tool = tools[0]

            const result = await tool._call({})

            expect(result).toContain('Error')
            expect(result).toContain('Named Area ID is required')
            expect(mockSecureFetch).not.toHaveBeenCalled()
        })
    })

    // =========================================================================
    // SearchNamedAreas Tool Tests
    // =========================================================================

    describe('SearchNamedAreasTool', () => {
        it('should make POST request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ items: [] })
            })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            const tool = tools[0]

            await tool._call({})

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/namedareas/search',
                expect.objectContaining({
                    method: 'POST',
                    headers: expect.objectContaining({
                        'Content-Type': 'application/json'
                    })
                })
            )
        })

        it('should include name filter when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ items: [] })
            })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            const tool = tools[0]

            await tool._call({ name: 'test' })

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            expect(sentBody.searchFilters).toBeDefined()
            expect(sentBody.searchFilters[0]).toHaveProperty('$_type', 'NameNamedAreaSearchFilter')
        })
    })

    // =========================================================================
    // OpenAPI Schema Compliance Tests
    // =========================================================================

    describe('OpenAPI Schema Compliance', () => {
        beforeAll(async () => {
            await initOpenApiValidator()
        })

        it('should send OpenAPI-compliant body for searchNamedAreas without filters', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            await tools[0]._call({})

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const result = await validateToolRequest('searchNamedAreas', sentBody)

            expect(result.errors).toEqual([])
            expect(result.valid).toBe(true)
            expect(sentBody).toHaveProperty('$_type', 'NamedAreaQuery')
        })

        it('should send OpenAPI-compliant body for searchNamedAreas with name filter', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            await tools[0]._call({ name: 'Test Area' })

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const result = await validateToolRequest('searchNamedAreas', sentBody)

            expect(result.errors).toEqual([])
            expect(result.valid).toBe(true)
            expect(sentBody.searchFilters[0].operator).toHaveProperty('$_type', 'ContainsStringOperator')
            expect(sentBody.searchFilters[0].operator).toHaveProperty('type', 'CONTAINS')
        })

        it('should send OpenAPI-compliant body for searchNamedAreas with siteId filter', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluNamedAreaTools({
                ...baseConfig,
                actions: ['searchNamedAreas']
            })
            await tools[0]._call({ siteId: 'site-123' })

            const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
            const result = await validateToolRequest('searchNamedAreas', sentBody)

            expect(result.errors).toEqual([])
            expect(result.valid).toBe(true)
            expect(sentBody.searchFilters[0].operator).toHaveProperty('$_type', 'EqualsIdOperator')
        })
    })
})
