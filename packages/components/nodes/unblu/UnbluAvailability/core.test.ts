import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest'
import { createUnbluAvailabilityTools } from './core'
import { initOpenApiValidator, validateRequest } from '../test-utils/openapi-validator'

// Mock secureFetch
vi.mock('../../../src/httpSecurity', () => ({
    secureFetch: vi.fn()
}))

import { secureFetch } from '../../../src/httpSecurity'

const mockSecureFetch = secureFetch as ReturnType<typeof vi.fn>

describe('UnbluAvailability Tools', () => {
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

    describe('createUnbluAvailabilityTools', () => {
        it('should return empty array when no actions specified', () => {
            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: []
            })
            expect(tools).toHaveLength(0)
        })

        it('should create getAgentAvailability tool when action is specified', () => {
            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            expect(tools).toHaveLength(1)
            expect(tools[0].name).toBe('get_unblu_agent_availability')
        })
    })

    // =========================================================================
    // GetAgentAvailability Tool Tests
    // =========================================================================

    describe('GetAgentAvailabilityTool', () => {
        it('should make GET request to correct endpoint', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ state: 'AVAILABLE' })
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            await tool._call({})

            expect(mockSecureFetch).toHaveBeenCalledWith(
                'https://unblu.example.com/app/rest/v4/availability/getAgentAvailability',
                expect.objectContaining({
                    method: 'GET',
                    headers: expect.objectContaining({
                        Authorization: 'Bearer test-api-secret'
                    })
                })
            )
        })

        it('should include userId query parameter when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ state: 'AVAILABLE' })
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            await tool._call({ userId: 'user-123' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('userId=user-123'),
                expect.any(Object)
            )
        })

        it('should include locale query parameter when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ state: 'AVAILABLE' })
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            await tool._call({ locale: 'en-US' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('locale=en-US'),
                expect.any(Object)
            )
        })

        it('should include namedAreaSiteId query parameter when provided', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ state: 'AVAILABLE' })
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            await tool._call({ namedAreaSiteId: 'site-123' })

            expect(mockSecureFetch).toHaveBeenCalledWith(
                expect.stringContaining('namedAreaSiteId=site-123'),
                expect.any(Object)
            )
        })

        it('should include multiple query parameters', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: true,
                text: async () => JSON.stringify({ state: 'BUSY' })
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            await tool._call({
                userId: 'user-123',
                locale: 'de-CH',
                ignoreAgentAvailabilityOverride: true
            })

            const calledUrl = mockSecureFetch.mock.calls[0][0]
            expect(calledUrl).toContain('userId=user-123')
            expect(calledUrl).toContain('locale=de-CH')
            expect(calledUrl).toContain('ignoreAgentAvailabilityOverride=true')
        })

        it('should handle API errors gracefully', async () => {
            mockSecureFetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                statusText: 'Internal Server Error',
                text: async () => 'Server error'
            })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            const tool = tools[0]

            const result = await tool._call({})

            expect(result).toContain('Error')
            expect(result).toContain('500')
        })
    })

    // =========================================================================
    // OpenAPI Schema Compliance Tests
    // =========================================================================

    describe('OpenAPI Schema Compliance', () => {
        beforeAll(async () => {
            await initOpenApiValidator()
        })

        it('should call valid OpenAPI endpoint for getAgentAvailability', async () => {
            mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })

            const tools = createUnbluAvailabilityTools({
                ...baseConfig,
                actions: ['getAgentAvailability']
            })
            await tools[0]._call({})

            // For GET requests without body, validate that the endpoint exists
            const result = await validateRequest('GET', '/availability/getAgentAvailability')

            expect(result.valid).toBe(true)
            expect(result.errors).toEqual([])
        })
    })
})
