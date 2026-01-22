import { authGet, authPost, authDelete } from '../../helpers/auth'

/**
 * Tests for filtering ChatFlows by IDs via the `ids` query parameter.
 *
 * Issue #47: Simplify queries of chat flows via the API
 *
 * The `ids` parameter allows fetching specific ChatFlows by their IDs in a single request,
 * avoiding N+1 queries when multiple flows are needed.
 */
describe('ChatFlows - Filter by IDs', () => {
    const createdFlowIds: string[] = []

    /**
     * Creates a minimal ChatFlow for testing purposes.
     */
    async function createTestChatflow(name: string, type: 'CHATFLOW' | 'AGENTFLOW' = 'CHATFLOW'): Promise<string> {
        const flowData = {
            nodes: [],
            edges: []
        }

        const response = await authPost('/api/v1/chatflows', {
            name,
            type,
            deployed: false,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })

        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create chatflow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        createdFlowIds.push(response.body.id)
        return response.body.id
    }

    afterAll(async () => {
        // Cleanup all created test flows
        for (const id of createdFlowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    describe('Basic ID Filtering', () => {
        it('should return a single chatflow when queried with one ID', async () => {
            const flowId = await createTestChatflow('E2E - Filter Single ID')

            const response = await authGet(`/api/v1/chatflows?ids=${flowId}`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(flowId)
            expect(response.body[0].name).toBe('E2E - Filter Single ID')
        })

        it('should return multiple chatflows when queried with multiple IDs', async () => {
            const flowId1 = await createTestChatflow('E2E - Filter Multiple 1')
            const flowId2 = await createTestChatflow('E2E - Filter Multiple 2')
            const flowId3 = await createTestChatflow('E2E - Filter Multiple 3')

            const response = await authGet(`/api/v1/chatflows?ids=${flowId1},${flowId2},${flowId3}`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(3)

            const returnedIds = response.body.map((flow: any) => flow.id)
            expect(returnedIds).toContain(flowId1)
            expect(returnedIds).toContain(flowId2)
            expect(returnedIds).toContain(flowId3)
        })

        it('should return empty array when queried with non-existent IDs', async () => {
            const nonExistentId = '00000000-0000-0000-0000-000000000000'

            const response = await authGet(`/api/v1/chatflows?ids=${nonExistentId}`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(0)
        })

        it('should return only existing chatflows when queried with mixed IDs', async () => {
            const existingFlowId = await createTestChatflow('E2E - Filter Mixed Existing')
            const nonExistentId = '00000000-0000-0000-0000-000000000001'

            const response = await authGet(`/api/v1/chatflows?ids=${existingFlowId},${nonExistentId}`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(existingFlowId)
        })
    })

    describe('Backward Compatibility', () => {
        it('should return all chatflows when no ids parameter is provided', async () => {
            // Create at least one flow to ensure there's something to return
            await createTestChatflow('E2E - Filter No Param')

            const response = await authGet('/api/v1/chatflows')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThan(0)
        })

        it('should return all chatflows when ids parameter is empty string', async () => {
            await createTestChatflow('E2E - Filter Empty Param')

            const response = await authGet('/api/v1/chatflows?ids=')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThan(0)
        })
    })

    describe('Combined Filters', () => {
        it('should filter by both IDs and type parameter', async () => {
            const chatflowId = await createTestChatflow('E2E - Filter Combined CHATFLOW', 'CHATFLOW')
            const agentflowId = await createTestChatflow('E2E - Filter Combined AGENTFLOW', 'AGENTFLOW')

            // Query both IDs but filter by CHATFLOW type
            const response = await authGet(`/api/v1/chatflows?ids=${chatflowId},${agentflowId}&type=CHATFLOW`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(chatflowId)
            expect(response.body[0].type).toBe('CHATFLOW')
        })

        it('should filter by IDs with pagination', async () => {
            const flowId1 = await createTestChatflow('E2E - Filter Pagination 1')
            const flowId2 = await createTestChatflow('E2E - Filter Pagination 2')
            const flowId3 = await createTestChatflow('E2E - Filter Pagination 3')

            // Query all 3 IDs but limit to 2 per page
            const response = await authGet(`/api/v1/chatflows?ids=${flowId1},${flowId2},${flowId3}&page=1&limit=2`)

            expect(response.status).toBe(200)
            // When pagination is used, response includes { data, total }
            expect(response.body.data).toBeDefined()
            expect(response.body.total).toBeDefined()
            expect(response.body.data.length).toBe(2)
            expect(response.body.total).toBe(3)
        })
    })

    describe('Edge Cases', () => {
        it('should trim whitespace from IDs', async () => {
            const flowId = await createTestChatflow('E2E - Filter Whitespace')

            // Add whitespace around the ID
            const response = await authGet(`/api/v1/chatflows?ids= ${flowId} `)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(flowId)
        })

        it('should not return duplicates when same ID is provided multiple times', async () => {
            const flowId = await createTestChatflow('E2E - Filter Duplicates')

            // Provide the same ID twice
            const response = await authGet(`/api/v1/chatflows?ids=${flowId},${flowId}`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(flowId)
        })

        it('should handle IDs with empty segments gracefully', async () => {
            const flowId = await createTestChatflow('E2E - Filter Empty Segments')

            // IDs with empty segments due to extra commas
            const response = await authGet(`/api/v1/chatflows?ids=${flowId},,`)

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBe(1)
            expect(response.body[0].id).toBe(flowId)
        })
    })
})
