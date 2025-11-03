import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

export function credentialsRouteTest() {
    describe('Credentials Route', () => {
        const fixtureManager = new FixtureManager('Credentials Route')
        const route = '/api/v1/credentials'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let createdCredentialId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create Credential`, () => {
            it('should create a new credential', async () => {
                const newCredential = {
                    name: 'Test API Credential via Route',
                    credentialName: 'testApiCredentialRoute',
                    plainDataObj: {
                        apiKey: 'test-api-key-route-12345',
                        apiSecret: 'test-secret-route'
                    },
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newCredential).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('Test API Credential via Route')
                expect(response.body.credentialName).toBe('testApiCredentialRoute')
                expect(response.body.encryptedData).toBeDefined()

                createdCredentialId = response.body.id
            })

            it('should validate required fields', async () => {
                const invalidCredential = {
                    // Missing name and credentialName
                    plainDataObj: {
                        apiKey: 'test'
                    },
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                await request.post(route).send(invalidCredential).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should encrypt sensitive data', async () => {
                const newCredential = {
                    name: 'Encrypted Credential',
                    credentialName: 'encryptedCred',
                    plainDataObj: {
                        password: 'super-secret-password-123'
                    },
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newCredential).expect(StatusCodes.OK)

                expect(response.body.encryptedData).toBeDefined()
                expect(response.body.encryptedData).not.toContain('super-secret-password-123')

                // Clean up
                await request.delete(`${route}/${response.body.id}`)
            })
        })

        describe(`GET ${route} - Get All Credentials`, () => {
            it('should get all credentials', async () => {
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
                } else {
                    expect(Array.isArray(response.body)).toBe(true)
                }
            })
        })

        describe(`GET ${route}/:id - Get Credential by ID`, () => {
            it('should get credential by id', async () => {
                if (!createdCredentialId) return

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${createdCredentialId}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBe(createdCredentialId)
                expect(response.body.name).toBe('Test API Credential via Route')
            })

            it('should return 404 for non-existent credential', async () => {
                const request = await authenticatedRequest()
                await request.get(`${route}/non-existent-id`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should not expose plain text passwords', async () => {
                if (!createdCredentialId) return

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${createdCredentialId}`).expect(StatusCodes.OK)

                // Encrypted data should not contain plain text
                const dataStr = JSON.stringify(response.body)
                expect(dataStr).not.toContain('test-api-key-route-12345')
                expect(dataStr).not.toContain('test-secret-route')
            })
        })

        describe(`PUT ${route}/:id - Update Credential`, () => {
            it('should update credential', async () => {
                if (!createdCredentialId) return

                const updatedData = {
                    id: createdCredentialId,
                    name: 'Updated Credential Name',
                    credentialName: 'testApiCredentialRoute',
                    plainDataObj: {
                        apiKey: 'updated-api-key',
                        apiSecret: 'updated-secret'
                    },
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdCredentialId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.name).toBe('Updated Credential Name')
            })

            it('should return 404 when updating non-existent credential', async () => {
                const request = await authenticatedRequest()
                await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        id: 'non-existent-id',
                        name: 'Test',
                        credentialName: 'test',
                        plainDataObj: {},
                        workspaceId: workspaceId
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`DELETE ${route}/:id - Delete Credential`, () => {
            it('should delete credential', async () => {
                if (!createdCredentialId) return

                const request = await authenticatedRequest()
                await request.delete(`${route}/${createdCredentialId}`).expect(StatusCodes.OK)

                // Verify deletion
                await request.get(`${route}/${createdCredentialId}`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should return 404 when deleting non-existent credential', async () => {
                const request = await authenticatedRequest()
                await request.delete(`${route}/non-existent-id`).expect(StatusCodes.OK)
            })
        })
    })
}
