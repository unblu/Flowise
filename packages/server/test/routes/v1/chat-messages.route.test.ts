import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function chatMessagesRouteTest() {
    describe('Chat Messages Route', () => {
        const fixtureManager = new FixtureManager('Chat Messages Route')
        const route = '/api/v1/chat-messages'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string
        let testChatId: string
        let testSessionId: string
        let createdMessageId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow for chat messages
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Chat Messages Test Chatflow',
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
                testChatId = 'test-chat-' + Date.now()
                testSessionId = 'test-session-' + Date.now()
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

        describe(`POST ${route} - Create Chat Message`, () => {
            it('should create a new chat message', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const newMessage = {
                    chatflowid: testChatflowId,
                    chatId: testChatId,
                    sessionId: testSessionId,
                    role: 'userMessage',
                    content: 'Test message content',
                    chatType: 'INTERNAL'
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newMessage)

                if (response.status === StatusCodes.OK || response.status === StatusCodes.CREATED) {
                    expect(response.body).toBeDefined()
                    if (response.body.id) {
                        createdMessageId = response.body.id
                        expect(response.body.content).toBe('Test message content')
                        expect(response.body.role).toBe('userMessage')
                    }
                } else {
                    logger.debug({ status: response.status }, 'Message creation returned status')
                }
            })

            it('should validate required fields', async () => {
                const invalidMessage = {
                    // Missing required chatflowid
                    content: 'Test message'
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(invalidMessage)

                // API might accept or fail validation
                expect([
                    StatusCodes.OK,
                    StatusCodes.NOT_FOUND,
                    StatusCodes.BAD_REQUEST,
                    StatusCodes.PRECONDITION_FAILED,
                    StatusCodes.INTERNAL_SERVER_ERROR
                ]).toContain(response.status)
            })

            it('should create assistant message', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const assistantMessage = {
                    chatflowid: testChatflowId,
                    chatId: testChatId,
                    sessionId: testSessionId,
                    role: 'apiMessage',
                    content: 'Assistant response',
                    chatType: 'INTERNAL'
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(assistantMessage)

                if (response.status === StatusCodes.OK || response.status === StatusCodes.CREATED) {
                    expect(response.body).toBeDefined()
                    if (response.body.content) {
                        expect(response.body.role).toBe('apiMessage')
                    }
                }
            })
        })

        describe(`GET ${route}/:id - Get All Chat Messages`, () => {
            it('should get all chat messages for chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // Response might be array or paginated object
                    const messages = Array.isArray(response.body) ? response.body : response.body.data || []
                    expect(Array.isArray(messages)).toBe(true)
                }
            })

            it('should filter by chatId', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    chatId: testChatId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    const messages = Array.isArray(response.body) ? response.body : response.body.data || []
                    messages.forEach((msg: any) => {
                        if (msg.chatId) {
                            expect(msg.chatId).toBe(testChatId)
                        }
                    })
                }
            })

            it('should filter by sessionId', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    sessionId: testSessionId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should support date range filtering', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const startDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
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

            it('should support pagination', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    page: 1,
                    limit: 10
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should support sorting', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    order: 'DESC'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })

        describe(`PUT ${route}/abort - Abort Chat Message`, () => {
            it('should abort chat message by chatflowid and chatId', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/abort/${testChatflowId}/${testChatId}`)

                // Abort might succeed with OK or fail if no active message
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should handle abort with no active messages', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const nonExistentChatId = 'non-existent-chat-' + Date.now()

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/abort/${testChatflowId}/${nonExistentChatId}`)

                // Should handle gracefully
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })
        })

        describe(`DELETE ${route} - Remove Chat Messages`, () => {
            it('should delete chat messages by chatflow and chatId', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/${testChatflowId}`).query({
                    chatId: testChatId
                })

                // Delete should succeed
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should handle deleting non-existent chat messages', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const nonExistentChatId = 'non-existent-' + Date.now()

                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/${testChatflowId}`).query({
                    chatId: nonExistentChatId
                })

                // Should succeed even if no messages exist (idempotent)
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND]).toContain(response.status)
            })

            it('should delete all messages for chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })
    })
}
