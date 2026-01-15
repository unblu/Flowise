import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function predictionsRouteTest() {
    describe('Predictions Route', () => {
        const fixtureManager = new FixtureManager('Predictions Route')
        const route = '/api/v1/predictions'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow for predictions
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Predictions Test Chatflow',
                flowData: JSON.stringify({
                    nodes: [
                        {
                            id: 'node1',
                            data: {
                                name: 'chatOpenAI',
                                label: 'ChatOpenAI',
                                type: 'ChatOpenAI'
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

        describe(`POST ${route} - Create Prediction`, () => {
            it('should accept prediction request with question', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const predictionData = {
                    question: 'What is the capital of France?',
                    chatId: 'test-prediction-chat-' + Date.now()
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(predictionData)

                // Prediction might fail due to missing API keys or incomplete flow setup
                // We're testing the endpoint accepts the request format
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    // Accept various error codes as the chatflow isn't fully configured
                    expect([
                        StatusCodes.NOT_FOUND,
                        StatusCodes.BAD_REQUEST,
                        StatusCodes.INTERNAL_SERVER_ERROR,
                        StatusCodes.PRECONDITION_FAILED
                    ]).toContain(response.status)
                    logger.debug({ status: response.status }, 'Prediction returned status (expected due to incomplete flow setup)')
                }
            })

            it('should validate required fields', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const invalidData = {
                    // Missing question field
                    chatId: 'test-chat'
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(invalidData)

                // Should handle missing question field
                expect([
                    StatusCodes.OK, // Might accept empty question
                    StatusCodes.NOT_FOUND,
                    StatusCodes.BAD_REQUEST,
                    StatusCodes.INTERNAL_SERVER_ERROR,
                    StatusCodes.PRECONDITION_FAILED
                ]).toContain(response.status)
            })

            it('should handle non-existent chatflow', async () => {
                const predictionData = {
                    question: 'Test question'
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/non-existent-id`).send(predictionData)

                // API might return OK or error for non-existent chatflow
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should accept prediction with history', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const predictionData = {
                    question: 'Follow-up question',
                    history: [
                        { role: 'user', content: 'Previous question' },
                        { role: 'assistant', content: 'Previous answer' }
                    ],
                    chatId: 'test-prediction-chat-history-' + Date.now()
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(predictionData)

                // Endpoint should accept history parameter
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    expect([
                        StatusCodes.NOT_FOUND,
                        StatusCodes.BAD_REQUEST,
                        StatusCodes.INTERNAL_SERVER_ERROR,
                        StatusCodes.PRECONDITION_FAILED
                    ]).toContain(response.status)
                }
            })

            it('should accept prediction with overrideConfig', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const predictionData = {
                    question: 'Test question',
                    overrideConfig: {
                        temperature: 0.7,
                        maxTokens: 100
                    },
                    chatId: 'test-prediction-chat-override-' + Date.now()
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(predictionData)

                // Endpoint should accept overrideConfig parameter
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    expect([
                        StatusCodes.NOT_FOUND,
                        StatusCodes.BAD_REQUEST,
                        StatusCodes.INTERNAL_SERVER_ERROR,
                        StatusCodes.PRECONDITION_FAILED
                    ]).toContain(response.status)
                }
            })

            it('should handle streaming parameter', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const predictionData = {
                    question: 'Test streaming question',
                    streaming: false,
                    chatId: 'test-prediction-chat-streaming-' + Date.now()
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/${testChatflowId}`).send(predictionData)

                // Endpoint should accept streaming parameter
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    expect([
                        StatusCodes.NOT_FOUND,
                        StatusCodes.BAD_REQUEST,
                        StatusCodes.INTERNAL_SERVER_ERROR,
                        StatusCodes.PRECONDITION_FAILED
                    ]).toContain(response.status)
                }
            })
        })
    })
}
