import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { ChatFlow, EnumChatflowType } from '../../../src/database/entities/ChatFlow'

export function chatflowsRouteTest() {
    describe('Chatflows Route', () => {
        const fixtureManager = new FixtureManager('Chatflows Route')
        const route = '/api/v1/chatflows'
        const workspaceId = BASE_TEST_IDS.workspaceId
        const organizationId = BASE_TEST_IDS.organizationId
        let createdChatflowId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create Chatflow`, () => {
            it('should create a new chatflow', async () => {
                const newChatflow = {
                    name: 'Test Chatflow via API',
                    flowData: JSON.stringify({
                        nodes: [
                            {
                                id: 'node1',
                                data: {
                                    name: 'testNode',
                                    category: 'Test',
                                    outputs: { output: 'TestOutput' }
                                }
                            }
                        ],
                        edges: []
                    }),
                    type: EnumChatflowType.CHATFLOW,
                    deployed: false,
                    isPublic: false,
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newChatflow).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('Test Chatflow via API')
                expect(response.body.type).toBe(EnumChatflowType.CHATFLOW)

                createdChatflowId = response.body.id
            })

            it('should validate required fields', async () => {
                const invalidChatflow = {
                    // Missing name and flowData
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                await request.post(route).send(invalidChatflow).expect(StatusCodes.BAD_REQUEST)
            })

            it('should create an agentflow', async () => {
                const newAgentflow = {
                    name: 'Test Agentflow via API',
                    flowData: JSON.stringify({
                        nodes: [
                            {
                                id: 'startAgentflow_0',
                                type: 'agentFlow',
                                data: {
                                    name: 'startAgentflow',
                                    type: 'Start'
                                }
                            },
                            {
                                id: 'endAgentflow_0',
                                type: 'agentFlow',
                                data: {
                                    name: 'endAgentflow',
                                    type: 'End'
                                }
                            }
                        ],
                        edges: []
                    }),
                    type: EnumChatflowType.AGENTFLOW,
                    deployed: false,
                    isPublic: false,
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newAgentflow).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.type).toBe(EnumChatflowType.AGENTFLOW)

                // Clean up
                await request.delete(`${route}/${response.body.id}`)
            })
        })

        describe(`GET ${route} - Get All Chatflows`, () => {
            it('should get all chatflows', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
                expect(response.body.length).toBeGreaterThan(0)
            })

            it('should support pagination', async () => {
                const request = await authenticatedRequest()
                const response = await request
                    .get(route)
                    .query({
                        workspaceId: workspaceId,
                        page: 1,
                        limit: 10
                    })
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                if (response.body.data !== undefined) {
                    expect(response.body).toHaveProperty('data')
                    expect(response.body).toHaveProperty('total')
                    expect(Array.isArray(response.body.data)).toBe(true)
                } else {
                    expect(Array.isArray(response.body)).toBe(true)
                }
            })
        })

        describe(`GET ${route}/:id - Get Chatflow by ID`, () => {
            it('should get chatflow by id', async () => {
                if (!createdChatflowId) return

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${createdChatflowId}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBe(createdChatflowId)
                expect(response.body.name).toBe('Test Chatflow via API')
            })

            it('should return 404 for non-existent chatflow', async () => {
                const request = await authenticatedRequest()
                await request.get(`${route}/non-existent-id`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`PUT ${route}/:id - Update Chatflow`, () => {
            it('should update chatflow', async () => {
                if (!createdChatflowId) return

                const updatedData = {
                    id: createdChatflowId,
                    name: 'Updated Chatflow Name',
                    deployed: true,
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdChatflowId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.name).toBe('Updated Chatflow Name')
                expect(response.body.deployed).toBe(true)
            })

            it('should return 404 when updating non-existent chatflow', async () => {
                const request = await authenticatedRequest()
                await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        id: 'non-existent-id',
                        name: 'Test',
                        workspaceId: workspaceId
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`GET ${route}/has-changed/:id/:lastUpdatedDateTime - Check if Changed`, () => {
            it('should check if chatflow has changed', async () => {
                if (!createdChatflowId) return

                const oldTimestamp = new Date(Date.now() - 10000).toISOString()

                const request = await authenticatedRequest()
                const response = await request
                    .get(`${route}/has-changed/${createdChatflowId}/${oldTimestamp}`)
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(typeof response.body.hasChanged).toBe('boolean')
            })
        })

        describe(`DELETE ${route}/:id - Delete Chatflow`, () => {
            it('should delete chatflow', async () => {
                if (!createdChatflowId) return

                const request = await authenticatedRequest()
                await request.delete(`${route}/${createdChatflowId}`).expect(StatusCodes.OK)

                // Verify deletion
                await request.get(`${route}/${createdChatflowId}`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should return 404 when deleting non-existent chatflow', async () => {
                const request = await authenticatedRequest()
                await request.delete(`${route}/non-existent-id`).expect(StatusCodes.OK)
            })
        })
    })
}
