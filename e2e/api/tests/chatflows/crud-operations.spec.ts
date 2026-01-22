import { authGet, authPost, authPut, authDelete } from '../../helpers/auth'

/**
 * Tests for ChatFlow CRUD operations via the API.
 *
 * Tests cover:
 * - POST /api/v1/chatflows (Create)
 * - GET /api/v1/chatflows/:id (Read)
 * - PUT /api/v1/chatflows/:id (Update)
 * - DELETE /api/v1/chatflows/:id (Delete)
 */
describe('ChatFlows - CRUD Operations', () => {
    const createdFlowIds: string[] = []

    /**
     * Minimal flow data for testing purposes.
     */
    const minimalFlowData = JSON.stringify({
        nodes: [],
        edges: []
    })

    afterAll(async () => {
        // Cleanup all created test flows
        for (const id of createdFlowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    describe('Create ChatFlow (POST /api/v1/chatflows)', () => {
        it('should create a CHATFLOW with minimal data', async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Create Minimal',
                type: 'CHATFLOW',
                flowData: minimalFlowData
            })

            expect(response.status).toBe(200)
            expect(response.body.id).toBeDefined()
            expect(response.body.name).toBe('E2E - CRUD Create Minimal')
            expect(response.body.type).toBe('CHATFLOW')

            createdFlowIds.push(response.body.id)
        })

        it('should create an AGENTFLOW', async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Create Agentflow',
                type: 'AGENTFLOW',
                flowData: minimalFlowData
            })

            expect(response.status).toBe(200)
            expect(response.body.id).toBeDefined()
            expect(response.body.type).toBe('AGENTFLOW')

            createdFlowIds.push(response.body.id)
        })

        it('should create a chatflow with all optional fields', async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Create Full',
                type: 'CHATFLOW',
                flowData: minimalFlowData,
                deployed: true,
                isPublic: false,
                category: 'Test Category'
            })

            expect(response.status).toBe(200)
            expect(response.body.deployed).toBe(true)
            expect(response.body.isPublic).toBe(false)
            expect(response.body.category).toBe('Test Category')

            createdFlowIds.push(response.body.id)
        })

        it('should reject invalid chatflow type', async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Invalid Type',
                type: 'INVALID_TYPE',
                flowData: minimalFlowData
            })

            expect(response.status).toBe(400)
        })

        it('should auto-generate timestamps on creation', async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Timestamps',
                type: 'CHATFLOW',
                flowData: minimalFlowData
            })

            expect(response.status).toBe(200)
            expect(response.body.createdDate).toBeDefined()
            expect(response.body.updatedDate).toBeDefined()

            // Verify timestamps are valid dates (not checking exact time due to timezone differences)
            const createdDate = new Date(response.body.createdDate)
            const updatedDate = new Date(response.body.updatedDate)
            expect(createdDate.getTime()).not.toBeNaN()
            expect(updatedDate.getTime()).not.toBeNaN()

            // createdDate and updatedDate should be equal or very close on creation
            expect(Math.abs(createdDate.getTime() - updatedDate.getTime())).toBeLessThan(1000)

            createdFlowIds.push(response.body.id)
        })
    })

    describe('Read ChatFlow (GET /api/v1/chatflows/:id)', () => {
        let testFlowId: string

        beforeAll(async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Read Test',
                type: 'CHATFLOW',
                flowData: minimalFlowData,
                category: 'Read Test Category'
            })
            testFlowId = response.body.id
            createdFlowIds.push(testFlowId)
        })

        it('should retrieve a chatflow by ID', async () => {
            const response = await authGet(`/api/v1/chatflows/${testFlowId}`)

            expect(response.status).toBe(200)
            expect(response.body.id).toBe(testFlowId)
            expect(response.body.name).toBe('E2E - CRUD Read Test')
            expect(response.body.type).toBe('CHATFLOW')
            expect(response.body.category).toBe('Read Test Category')
        })

        it('should return 404 for non-existent chatflow', async () => {
            const nonExistentId = '00000000-0000-0000-0000-000000000000'

            const response = await authGet(`/api/v1/chatflows/${nonExistentId}`)

            expect(response.status).toBe(404)
        })

        it('should include flowData in response', async () => {
            const response = await authGet(`/api/v1/chatflows/${testFlowId}`)

            expect(response.status).toBe(200)
            expect(response.body.flowData).toBeDefined()

            const parsedFlowData = JSON.parse(response.body.flowData)
            expect(parsedFlowData.nodes).toBeDefined()
            expect(parsedFlowData.edges).toBeDefined()
        })
    })

    describe('Update ChatFlow (PUT /api/v1/chatflows/:id)', () => {
        let testFlowId: string

        beforeAll(async () => {
            const response = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Update Test',
                type: 'CHATFLOW',
                flowData: minimalFlowData
            })
            testFlowId = response.body.id
            createdFlowIds.push(testFlowId)
        })

        it('should update chatflow name', async () => {
            const response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                name: 'E2E - CRUD Updated Name'
            })

            expect(response.status).toBe(200)
            expect(response.body.name).toBe('E2E - CRUD Updated Name')
        })

        it('should update chatflow category', async () => {
            const response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                category: 'Updated Category'
            })

            expect(response.status).toBe(200)
            expect(response.body.category).toBe('Updated Category')
        })

        it('should update deployed status', async () => {
            // First set to true
            let response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                deployed: true
            })
            expect(response.status).toBe(200)
            expect(response.body.deployed).toBe(true)

            // Then set to false
            response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                deployed: false
            })
            expect(response.status).toBe(200)
            expect(response.body.deployed).toBe(false)
        })

        it('should update isPublic flag', async () => {
            const response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                isPublic: true
            })

            expect(response.status).toBe(200)
            expect(response.body.isPublic).toBe(true)
        })

        it('should update updatedDate on modification', async () => {
            // Get the current state first
            const beforeResponse = await authGet(`/api/v1/chatflows/${testFlowId}`)
            const beforeUpdatedDate = new Date(beforeResponse.body.updatedDate)

            // Small delay to ensure time difference
            await new Promise((resolve) => setTimeout(resolve, 100))

            const response = await authPut(`/api/v1/chatflows/${testFlowId}`, {
                name: 'E2E - CRUD Timestamp Update'
            })

            expect(response.status).toBe(200)
            const afterUpdatedDate = new Date(response.body.updatedDate)

            // updatedDate should be different (later) than before the update
            // Using server-side timestamps to avoid timezone issues
            expect(afterUpdatedDate.getTime()).toBeGreaterThan(beforeUpdatedDate.getTime())
        })

        it('should return 404 when updating non-existent chatflow', async () => {
            const nonExistentId = '00000000-0000-0000-0000-000000000000'

            const response = await authPut(`/api/v1/chatflows/${nonExistentId}`, {
                name: 'Should Not Update'
            })

            expect(response.status).toBe(404)
        })
    })

    describe('Delete ChatFlow (DELETE /api/v1/chatflows/:id)', () => {
        it('should delete an existing chatflow', async () => {
            // Create a flow to delete
            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD Delete Test',
                type: 'CHATFLOW',
                flowData: minimalFlowData
            })
            const flowId = createResponse.body.id

            // Delete the flow
            const deleteResponse = await authDelete(`/api/v1/chatflows/${flowId}`)
            expect(deleteResponse.status).toBe(200)

            // Verify it's deleted
            const getResponse = await authGet(`/api/v1/chatflows/${flowId}`)
            expect(getResponse.status).toBe(404)
        })

        it('should return success even for non-existent chatflow', async () => {
            // TypeORM's delete returns affected count, but doesn't throw for non-existent
            const nonExistentId = '00000000-0000-0000-0000-000000000000'

            const response = await authDelete(`/api/v1/chatflows/${nonExistentId}`)

            // Delete typically returns 200 with affected count
            expect([200, 404]).toContain(response.status)
        })
    })

    describe('List ChatFlows (GET /api/v1/chatflows)', () => {
        beforeAll(async () => {
            // Create some test flows for listing
            for (let i = 1; i <= 3; i++) {
                const response = await authPost('/api/v1/chatflows', {
                    name: `E2E - CRUD List Test ${i}`,
                    type: 'CHATFLOW',
                    flowData: minimalFlowData
                })
                createdFlowIds.push(response.body.id)
            }
        })

        it('should list all chatflows', async () => {
            const response = await authGet('/api/v1/chatflows')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThanOrEqual(3)
        })

        it('should filter by type=CHATFLOW', async () => {
            const response = await authGet('/api/v1/chatflows?type=CHATFLOW')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            response.body.forEach((flow: any) => {
                expect(flow.type).toBe('CHATFLOW')
            })
        })

        it('should filter by type=AGENTFLOW', async () => {
            // Create an agentflow for this test
            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - CRUD List Agentflow',
                type: 'AGENTFLOW',
                flowData: minimalFlowData
            })
            createdFlowIds.push(createResponse.body.id)

            const response = await authGet('/api/v1/chatflows?type=AGENTFLOW')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)
            expect(response.body.length).toBeGreaterThanOrEqual(1)
            response.body.forEach((flow: any) => {
                expect(flow.type).toBe('AGENTFLOW')
            })
        })

        it('should support pagination with page and limit', async () => {
            const response = await authGet('/api/v1/chatflows?page=1&limit=2')

            expect(response.status).toBe(200)
            expect(response.body.data).toBeDefined()
            expect(response.body.total).toBeDefined()
            expect(response.body.data.length).toBeLessThanOrEqual(2)
            expect(response.body.total).toBeGreaterThanOrEqual(response.body.data.length)
        })

        it('should return results ordered by updatedDate descending', async () => {
            const response = await authGet('/api/v1/chatflows')

            expect(response.status).toBe(200)
            expect(Array.isArray(response.body)).toBe(true)

            if (response.body.length >= 2) {
                for (let i = 0; i < response.body.length - 1; i++) {
                    const currentDate = new Date(response.body[i].updatedDate)
                    const nextDate = new Date(response.body[i + 1].updatedDate)
                    expect(currentDate.getTime()).toBeGreaterThanOrEqual(nextDate.getTime())
                }
            }
        })
    })
})
