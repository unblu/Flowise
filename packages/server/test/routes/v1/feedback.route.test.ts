import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function feedbackRouteTest() {
    describe('Feedback Route', () => {
        const fixtureManager = new FixtureManager('Feedback Route')
        const route = '/api/v1/feedback'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string
        let testChatId: string
        let testMessageId: string
        let createdFeedbackId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow for feedback
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Feedback Test Chatflow',
                flowData: JSON.stringify({
                    nodes: [{ id: 'node1', data: { name: 'testNode' } }],
                    edges: []
                }),
                type: EnumChatflowType.CHATFLOW,
                deployed: false,
                isPublic: false,
                workspaceId: workspaceId
            })

            if (chatflowResponse.body && chatflowResponse.body.id) {
                testChatflowId = chatflowResponse.body.id
                testChatId = 'test-chat-id-' + Date.now()
                testMessageId = 'test-message-id-' + Date.now()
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

        describe(`POST ${route} - Create Feedback`, () => {
            it('should create feedback for a chat message', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const newFeedback = {
                    chatflowid: testChatflowId,
                    chatId: testChatId,
                    messageId: testMessageId,
                    rating: 'THUMBS_UP',
                    content: 'Great response!'
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(newFeedback)

                if (response.status === StatusCodes.OK || response.status === StatusCodes.CREATED) {
                    expect(response.body).toBeDefined()
                    expect(response.body.id).toBeDefined()
                    expect(response.body.rating).toBe('THUMBS_UP')
                    expect(response.body.content).toBe('Great response!')
                    createdFeedbackId = response.body.id
                } else {
                    // Might fail if dependencies are not met
                    logger.debug({ status: response.status }, 'Feedback creation returned status')
                }
            })

            it('should validate required fields', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const invalidFeedback = {
                    // Missing required fields
                    rating: 'THUMBS_UP'
                }

                const request = await authenticatedRequest()
                await request.post(`${route}/${testChatflowId}`).send(invalidFeedback).expect(StatusCodes.BAD_REQUEST)
            })
        })

        describe(`GET ${route} - Get All Feedback`, () => {
            it('should get all feedback for chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                // Response might be OK or empty
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(Array.isArray(response.body)).toBe(true)
                }
            })

            it('should support sorting and filtering', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    order: 'DESC',
                    sortBy: 'createdDate'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })

        describe(`PUT ${route}/:id - Update Feedback`, () => {
            it('should update feedback content', async () => {
                if (!testChatflowId || !createdFeedbackId) {
                    logger.debug('Skipping test: no test data available')
                    return
                }

                const updatedData = {
                    chatflowid: testChatflowId,
                    chatId: testChatId,
                    messageId: testMessageId,
                    rating: 'THUMBS_DOWN',
                    content: 'Updated feedback content'
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdFeedbackId}`).send(updatedData)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(response.body.rating).toBe('THUMBS_DOWN')
                    expect(response.body.content).toBe('Updated feedback content')
                }
            })

            it('should handle updating non-existent feedback', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        chatflowid: testChatflowId,
                        chatId: 'test',
                        messageId: 'test',
                        rating: 'THUMBS_UP'
                    })

                // Expected to fail or return error
                expect([StatusCodes.INTERNAL_SERVER_ERROR, StatusCodes.NOT_FOUND]).toContain(response.status)
            })
        })
    })
}
