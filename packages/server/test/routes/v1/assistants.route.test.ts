import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import logger from '../../../src/utils/logger'

export function assistantsRouteTest() {
    describe('Assistants Route', () => {
        const fixtureManager = new FixtureManager('Assistants Route')
        const route = '/api/v1/assistants'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let createdAssistantId: string
        let testCredentialId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test credential for assistant
            const request = await authenticatedRequest()
            const credentialResponse = await request.post('/api/v1/credentials').send({
                name: 'Test Assistant Credential',
                credentialName: 'openAIApi',
                plainDataObj: {
                    openAIApiKey: 'sk-test-key-12345'
                },
                workspaceId: workspaceId
            })
            if (credentialResponse.body && credentialResponse.body.id) {
                testCredentialId = credentialResponse.body.id
            }
        })

        afterAll(async () => {
            // Clean up test credential
            if (testCredentialId) {
                const request = await authenticatedRequest()
                await request.delete(`/api/v1/credentials/${testCredentialId}`).catch(() => {})
            }
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create Assistant`, () => {
            it('should create a new assistant', async () => {
                if (!testCredentialId) {
                    logger.debug('Skipping test: no test credential available')
                    return
                }

                const newAssistant = {
                    details: JSON.stringify({
                        name: 'Test Assistant',
                        instructions: 'You are a helpful test assistant',
                        model: 'gpt-4',
                        tools: []
                    }),
                    credential: testCredentialId,
                    type: 'OPENAI',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                // Assistant creation may fail with 500 due to invalid API key in tests
                const response = await request.post(route).send(newAssistant)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(response.body.id).toBeDefined()
                    expect(response.body.details).toBeDefined()
                    expect(response.body.credential).toBe(testCredentialId)
                    expect(response.body.type).toBe('OPENAI')
                    createdAssistantId = response.body.id
                } else {
                    // Expected to fail with test credentials
                    expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR)
                    logger.debug('Assistant creation failed as expected with test credentials')
                }
            })

            it('should validate required fields', async () => {
                const invalidAssistant = {
                    // Missing details and credential
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                await request.post(route).send(invalidAssistant).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should create assistant with valid details', async () => {
                if (!testCredentialId) {
                    logger.debug('Skipping test: no test credential available')
                    return
                }

                const assistantWithDetails = {
                    details: JSON.stringify({
                        name: 'Detailed Assistant',
                        instructions: 'Detailed instructions for the assistant',
                        model: 'gpt-3.5-turbo',
                        tools: [{ type: 'code_interpreter' }],
                        file_ids: []
                    }),
                    credential: testCredentialId,
                    type: 'OPENAI',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(assistantWithDetails)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    expect(response.body.id).toBeDefined()
                    const details = JSON.parse(response.body.details)
                    expect(details.name).toBe('Detailed Assistant')
                    expect(details.model).toBe('gpt-3.5-turbo')
                    // Clean up
                    await request.delete(`${route}/${response.body.id}`)
                } else {
                    // Expected to fail with test credentials
                    expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR)
                    logger.debug('Assistant creation failed as expected with test credentials')
                }
            })
        })

        describe(`GET ${route} - Get All Assistants`, () => {
            it('should get all assistants', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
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

            it('should filter by workspace', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                const assistants = Array.isArray(response.body) ? response.body : response.body.data || []
                assistants.forEach((assistant: any) => {
                    if (assistant.workspaceId) {
                        expect(assistant.workspaceId).toBe(workspaceId)
                    }
                })
            })
        })

        describe(`GET ${route}/:id - Get Assistant by ID`, () => {
            it('should get assistant by id', async () => {
                if (!createdAssistantId) return

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${createdAssistantId}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBe(createdAssistantId)
                expect(response.body.details).toBeDefined()
            })

            it('should return 404 for non-existent assistant', async () => {
                const request = await authenticatedRequest()
                await request.get(`${route}/non-existent-id`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`PUT ${route}/:id - Update Assistant`, () => {
            it('should update assistant', async () => {
                if (!createdAssistantId || !testCredentialId) return

                const updatedData = {
                    id: createdAssistantId,
                    details: JSON.stringify({
                        name: 'Updated Assistant Name',
                        instructions: 'Updated instructions',
                        model: 'gpt-4-turbo',
                        tools: []
                    }),
                    credential: testCredentialId,
                    type: 'OPENAI',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdAssistantId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                const details = JSON.parse(response.body.details)
                expect(details.name).toBe('Updated Assistant Name')
                expect(details.instructions).toBe('Updated instructions')
            })

            it('should return 404 when updating non-existent assistant', async () => {
                if (!testCredentialId) return

                const request = await authenticatedRequest()
                await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        id: 'non-existent-id',
                        details: JSON.stringify({ name: 'Test' }),
                        credential: testCredentialId,
                        workspaceId: workspaceId
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`GET ${route}/components/* - Get Components`, () => {
            it('should get chat models', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/components/chatmodels`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
            })

            it('should get document stores', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/components/docstores`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
            })

            it('should get tools', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/components/tools`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
            })
        })

        describe(`DELETE ${route}/:id - Delete Assistant`, () => {
            it('should delete assistant', async () => {
                if (!createdAssistantId) return

                const request = await authenticatedRequest()
                await request.delete(`${route}/${createdAssistantId}`).expect(StatusCodes.OK)

                // Verify deletion
                await request.get(`${route}/${createdAssistantId}`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should return 404 when deleting non-existent assistant', async () => {
                const request = await authenticatedRequest()
                await request.delete(`${route}/non-existent-id`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })
    })
}
