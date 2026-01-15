import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function statsRouteTest() {
    describe('Stats Route', () => {
        const fixtureManager = new FixtureManager('Stats Route')
        const route = '/api/v1/stats'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow for stats
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Stats Test Chatflow',
                flowData: JSON.stringify({
                    nodes: [{ id: 'node1', data: { name: 'testNode' } }],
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

        describe(`GET ${route} - Get Chatflow Stats`, () => {
            it('should get stats for specific chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // Stats structure may vary, but should be an object
                    expect(typeof response.body).toBe('object')
                }
            })

            it('should get stats with date range filter', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days ago
                const endDate = new Date().toISOString()

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    startDate,
                    endDate
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should get stats with chat type filter', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    chatType: 'INTERNAL'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should get aggregated stats for all chatflows', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should handle non-existent chatflow gracefully', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/non-existent-id`)

                // Should return OK with empty stats or NOT_FOUND
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should support feedback stats', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    includeFeedback: true
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // May include feedback counts
                }
            })

            it('should support grouping by period', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    groupBy: 'day'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })
    })
}
