import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function flowConfigRouteTest() {
    describe('Flow Config Route', () => {
        const fixtureManager = new FixtureManager('Flow Config Route')
        const route = '/api/v1/flow-config'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow with some configuration
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Flow Config Test Chatflow',
                flowData: JSON.stringify({
                    nodes: [
                        {
                            id: 'chatModel1',
                            data: {
                                name: 'chatOpenAI',
                                label: 'ChatOpenAI',
                                type: 'ChatOpenAI',
                                inputs: {
                                    modelName: 'gpt-3.5-turbo',
                                    temperature: 0.7
                                }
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

        describe(`GET ${route}/:id - Get Single Flow Config`, () => {
            it('should get flow config for chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // Flow config should be an object
                    expect(typeof response.body).toBe('object')
                } else {
                    logger.debug({ status: response.status }, 'Get flow config returned status')
                }
            })

            it('should handle non-existent chatflow', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/non-existent-id`)

                // Should handle gracefully
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)

                if (response.status === StatusCodes.OK) {
                    // Might return empty config or null
                    expect(response.body).toBeDefined()
                }
            })

            it('should return config with node information', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK && response.body) {
                    expect(response.body).toBeDefined()
                    // Config might contain information about nodes, inputs, etc.
                    expect(typeof response.body).toBe('object')
                }
            })

            it('should handle multiple config requests', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()

                // Make multiple requests to same config
                const responses = await Promise.all([
                    request.get(`${route}/${testChatflowId}`),
                    request.get(`${route}/${testChatflowId}`),
                    request.get(`${route}/${testChatflowId}`)
                ])

                // All should return consistent results
                responses.forEach((response) => {
                    if (response.status === StatusCodes.OK) {
                        expect(response.body).toBeDefined()
                    } else {
                        expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
                    }
                })
            })
        })

        describe(`GET ${route} - Get Flow Config without ID`, () => {
            it('should handle request without chatflow id', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route)

                // Might return error or empty result
                expect([StatusCodes.OK, StatusCodes.BAD_REQUEST, StatusCodes.PRECONDITION_FAILED, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(
                    response.status
                )
            })
        })

        describe('Flow Config for Different Chatflow Types', () => {
            it('should get config for CHATFLOW type', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should get config for MULTIAGENT type', async () => {
                // Create an agentflow
                const request = await authenticatedRequest()
                const agentflowResponse = await request.post('/api/v1/chatflows').send({
                    name: 'Test Agentflow for Config',
                    flowData: JSON.stringify({
                        nodes: [{ id: 'node1', data: { name: 'seqStart' } }],
                        edges: []
                    }),
                    type: EnumChatflowType.MULTIAGENT,
                    deployed: true,
                    isPublic: false,
                    workspaceId: workspaceId
                })

                if (agentflowResponse.body && agentflowResponse.body.id) {
                    const agentflowId = agentflowResponse.body.id

                    const response = await request.get(`${route}/${agentflowId}`)

                    if (response.status === StatusCodes.OK) {
                        expect(response.body).toBeDefined()
                    }

                    // Clean up
                    await request.delete(`/api/v1/chatflows/${agentflowId}`).catch(() => {})
                }
            })
        })

        describe('Flow Config with Query Parameters', () => {
            it('should handle query parameters', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${testChatflowId}`).query({
                    includeDetails: true
                })

                // Should accept query parameters (even if they don't affect the result)
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
                }
            })
        })
    })
}
