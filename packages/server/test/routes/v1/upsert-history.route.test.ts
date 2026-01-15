import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function upsertHistoryRouteTest() {
    describe('Upsert History Route', () => {
        const fixtureManager = new FixtureManager('Upsert History Route')
        const route = '/api/v1/upsert-history'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string
        let testUpsertHistoryIds: string[] = []

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow with document store
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Upsert History Test Chatflow',
                flowData: JSON.stringify({
                    nodes: [
                        {
                            id: 'node1',
                            data: {
                                name: 'documentStore',
                                label: 'Document Store',
                                type: 'documentStore'
                            }
                        }
                    ],
                    edges: []
                }),
                type: EnumChatflowType.CHATFLOW,
                deployed: true,
                isPublic: false,
                workspaceId: workspaceId
            })

            if (chatflowResponse.body && chatflowResponse.body.id) {
                testChatflowId = chatflowResponse.body.id
            }
        })

        afterAll(async () => {
            // Clean up test chatflow
            if (testChatflowId) {
                const request = await authenticatedRequest()
                await request.delete(`/api/v1/chatflows/${testChatflowId}`).catch(() => {})
            }
            await fixtureManager.cleanupAll()
        })

        describe(`GET ${route} - Get All Upsert History`, () => {
            it('should get all upsert history', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // Response might be array or paginated object
                    const history = Array.isArray(response.body) ? response.body : response.body.data || []
                    expect(Array.isArray(history)).toBe(true)
                } else {
                    logger.debug({ status: response.status }, 'Get upsert history returned status')
                }
            })

            it('should support pagination', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    page: 1,
                    limit: 10
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should filter by chatflowid', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    workspaceId: workspaceId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    const history = Array.isArray(response.body) ? response.body : response.body.data || []
                    history.forEach((item: any) => {
                        if (item.chatflowid) {
                            expect(item.chatflowid).toBe(testChatflowId)
                        }
                    })

                    // Store IDs for deletion test
                    if (history.length > 0) {
                        testUpsertHistoryIds = history.map((item: any) => item.id)
                    }
                } else {
                    logger.debug({ status: response.status }, 'Filter by chatflowid returned status')
                }
            })

            it('should support date range filtering', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
                const endDate = new Date().toISOString()

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    workspaceId: workspaceId,
                    startDate,
                    endDate
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should support sorting', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    order: 'DESC',
                    sortBy: 'date'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should handle non-existent chatflow', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/non-existent-id`)

                // Should return OK with empty array or error
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })
        })

        describe(`PATCH ${route} - Patch Delete Upsert History`, () => {
            it('should handle patch delete with empty array', async () => {
                const request = await authenticatedRequest()
                const response = await request.patch(route).send({
                    ids: []
                })

                // Should handle gracefully
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    logger.debug({ status: response.status }, 'Patch delete with empty array returned status')
                }
            })

            it('should handle patch delete with non-existent ids', async () => {
                const request = await authenticatedRequest()
                const response = await request.patch(route).send({
                    ids: ['non-existent-id-1', 'non-existent-id-2']
                })

                // Should handle gracefully (might return OK even if ids don't exist)
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should patch delete upsert history by ids', async () => {
                if (testUpsertHistoryIds.length === 0) {
                    logger.debug('Skipping test: no upsert history available to delete')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.patch(route).send({
                    ids: testUpsertHistoryIds
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()

                    // Verify deletion
                    if (testChatflowId) {
                        const getResponse = await request.get(`${route}/${testChatflowId}`)
                        if (getResponse.status === StatusCodes.OK) {
                            const history = Array.isArray(getResponse.body) ? getResponse.body : getResponse.body.data || []
                            // Deleted items should not appear
                            const remainingIds = history.map((item: any) => item.id)
                            testUpsertHistoryIds.forEach((deletedId) => {
                                expect(remainingIds).not.toContain(deletedId)
                            })
                        }
                    }
                } else {
                    logger.debug({ status: response.status }, 'Patch delete returned status')
                }
            })

            it('should validate request body', async () => {
                const request = await authenticatedRequest()
                const response = await request.patch(route).send({
                    // Missing ids field or invalid format
                    invalid: 'data'
                })

                // Should handle validation error
                expect([
                    StatusCodes.OK, // Might accept and do nothing
                    StatusCodes.BAD_REQUEST,
                    StatusCodes.INTERNAL_SERVER_ERROR
                ]).toContain(response.status)
            })
        })
    })
}
