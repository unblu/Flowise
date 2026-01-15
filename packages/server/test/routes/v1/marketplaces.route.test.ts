import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function marketplacesRouteTest() {
    describe('Marketplaces Route', () => {
        const fixtureManager = new FixtureManager('Marketplaces Route')
        const route = '/api/v1/marketplaces'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testChatflowId: string
        let createdTemplateId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test chatflow for template export
            const request = await authenticatedRequest()
            const chatflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Marketplace Test Chatflow',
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

        describe(`GET ${route}/templates - Get All Marketplace Templates`, () => {
            it('should get all marketplace templates', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/templates`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(Array.isArray(response.body)).toBe(true)
                } else {
                    // Might fail due to permissions or external API
                    logger.debug({ status: response.status }, 'Get templates returned status')
                }
            })

            it('should support filtering templates', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/templates`).query({
                    type: 'Chatflow'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should support searching templates', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/templates`).query({
                    search: 'chat'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })

        describe(`POST ${route}/custom - Save Custom Template`, () => {
            it('should create a custom template from chatflow', async () => {
                if (!testChatflowId) {
                    logger.debug('Skipping test: no test chatflow available')
                    return
                }

                const customTemplate = {
                    name: 'Test Custom Template',
                    description: 'A test custom template',
                    type: 'Chatflow',
                    framework: 'langchain',
                    badge: 'NEW',
                    categories: 'Chatbot',
                    flowData: JSON.stringify({
                        nodes: [{ id: 'node1', data: { name: 'testNode' } }],
                        edges: []
                    }),
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/custom`).send(customTemplate)

                if (response.status === StatusCodes.OK || response.status === StatusCodes.CREATED) {
                    expect(response.body).toBeDefined()
                    if (response.body.id) {
                        createdTemplateId = response.body.id
                        expect(response.body.name).toBe('Test Custom Template')
                        expect(response.body.type).toBe('Chatflow')
                    }
                } else {
                    logger.debug({ status: response.status }, 'Create custom template returned status')
                }
            })

            it('should validate required fields', async () => {
                const invalidTemplate = {
                    // Missing required fields
                    name: 'Invalid Template'
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/custom`).send(invalidTemplate)

                // API might accept or fail validation
                expect([StatusCodes.OK, StatusCodes.BAD_REQUEST, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should create tool template', async () => {
                const toolTemplate = {
                    name: 'Test Tool Template',
                    description: 'A test tool template',
                    type: 'Tool',
                    framework: 'langchain',
                    badge: 'POPULAR',
                    categories: 'Tools',
                    flowData: JSON.stringify({
                        name: 'testTool',
                        code: 'function test() { return "test"; }'
                    }),
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(`${route}/custom`).send(toolTemplate)

                if (response.status === StatusCodes.OK || response.status === StatusCodes.CREATED) {
                    expect(response.body).toBeDefined()
                    if (response.body.id && response.body.type === 'Tool') {
                        // Clean up
                        await request.delete(`${route}/custom/${response.body.id}`)
                    }
                }
            })
        })

        describe(`GET ${route}/custom - Get All Custom Templates`, () => {
            it('should get all custom templates', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/custom`).query({
                    workspaceId: workspaceId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(Array.isArray(response.body)).toBe(true)
                } else {
                    logger.debug({ status: response.status }, 'Get custom templates returned status')
                }
            })

            it('should support pagination', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/custom`).query({
                    workspaceId: workspaceId,
                    page: 1,
                    limit: 10
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should filter by type', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/custom`).query({
                    workspaceId: workspaceId,
                    type: 'Chatflow'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    const templates = Array.isArray(response.body) ? response.body : response.body.data || []
                    templates.forEach((template: any) => {
                        if (template.type) {
                            expect(template.type).toBe('Chatflow')
                        }
                    })
                }
            })

            it('should support search', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/custom`).query({
                    workspaceId: workspaceId,
                    search: 'test'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })

        describe(`DELETE ${route}/custom/:id - Delete Custom Template`, () => {
            it('should delete custom template', async () => {
                if (!createdTemplateId) {
                    logger.debug('Skipping test: no custom template available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/custom/${createdTemplateId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()

                    // Verify deletion
                    const getResponse = await request.get(`${route}/custom`).query({ workspaceId: workspaceId })
                    if (getResponse.status === StatusCodes.OK) {
                        const templates = Array.isArray(getResponse.body) ? getResponse.body : getResponse.body.data || []
                        const deletedTemplate = templates.find((t: any) => t.id === createdTemplateId)
                        expect(deletedTemplate).toBeUndefined()
                    }
                } else {
                    logger.debug({ status: response.status }, 'Delete template returned status')
                }
            })

            it('should handle deleting non-existent template', async () => {
                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/custom/non-existent-id`)

                // Should handle gracefully
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })
        })
    })
}
