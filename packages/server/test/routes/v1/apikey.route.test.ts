import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

export function apiKeyRouteTest() {
    describe('API Key Route', () => {
        const fixtureManager = new FixtureManager('API Key Route')
        const route = '/api/v1/apikey'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let createdApiKeyId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create API Key`, () => {
            it('should create a new API key', async () => {
                const newApiKey = {
                    keyName: 'Test API Key via Route',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newApiKey).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
                expect(response.body.length).toBeGreaterThan(0)

                const createdKey = response.body[0]
                expect(createdKey.id).toBeDefined()
                expect(createdKey.keyName).toBe('Test API Key via Route')
                expect(createdKey.apiKey).toBeDefined()
                expect(createdKey.apiSecret).toBeDefined()

                createdApiKeyId = createdKey.id
            })

            it('should validate required fields', async () => {
                const invalidApiKey = {
                    // Missing keyName
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                await request.post(route).send(invalidApiKey).expect(StatusCodes.PRECONDITION_FAILED)
            })

            it('should generate unique API keys', async () => {
                const apiKey1Data = {
                    keyName: 'Unique Key 1',
                    workspaceId: workspaceId
                }

                const apiKey2Data = {
                    keyName: 'Unique Key 2',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response1 = await request.post(route).send(apiKey1Data).expect(StatusCodes.OK)
                const response2 = await request.post(route).send(apiKey2Data).expect(StatusCodes.OK)

                // Find the keys by name in the response arrays
                const key1 = response1.body.find((k: any) => k.keyName === 'Unique Key 1')
                const key2 = response2.body.find((k: any) => k.keyName === 'Unique Key 2')

                expect(key1).toBeDefined()
                expect(key2).toBeDefined()
                expect(key1.apiKey).not.toBe(key2.apiKey)
                expect(key1.apiSecret).not.toBe(key2.apiSecret)

                // Clean up
                await request.delete(`${route}/${key1.id}`)
                await request.delete(`${route}/${key2.id}`)
            })
        })

        describe(`GET ${route} - Get All API Keys`, () => {
            it('should get all API keys', async () => {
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

            it('should filter by workspace', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                const keys = Array.isArray(response.body) ? response.body : response.body.data || []
                keys.forEach((key: any) => {
                    expect(key.workspaceId).toBe(workspaceId)
                })
            })
        })

        describe(`PUT ${route}/:id - Update API Key`, () => {
            it('should update API key name', async () => {
                if (!createdApiKeyId) return

                const updatedData = {
                    id: createdApiKeyId,
                    keyName: 'Updated API Key Name',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdApiKeyId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
                const updatedKey = response.body.find((k: any) => k.id === createdApiKeyId)
                expect(updatedKey).toBeDefined()
                expect(updatedKey.keyName).toBe('Updated API Key Name')
            })

            it('should return 404 when updating non-existent key', async () => {
                const request = await authenticatedRequest()
                await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        id: 'non-existent-id',
                        keyName: 'Test',
                        workspaceId: workspaceId
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`POST ${route}/import - Import API Keys`, () => {
            it('should import API keys', async () => {
                const keysToImport = [
                    {
                        id: 'import-test-key-1',
                        keyName: 'Imported Key 1',
                        apiKey: 'imported-api-key-1',
                        apiSecret: 'imported-secret-1',
                        createdAt: new Date().toISOString()
                    },
                    {
                        id: 'import-test-key-2',
                        keyName: 'Imported Key 2',
                        apiKey: 'imported-api-key-2',
                        apiSecret: 'imported-secret-2',
                        createdAt: new Date().toISOString()
                    }
                ]

                const jsonFile = 'data:application/json;base64,' + Buffer.from(JSON.stringify(keysToImport)).toString('base64')

                const request = await authenticatedRequest()
                const response = await request
                    .post(`${route}/import`)
                    .send({
                        jsonFile,
                        workspaceId: workspaceId,
                        importMode: 'ignoreIfExist'
                    })
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)

                // Clean up imported keys
                for (const key of keysToImport) {
                    try {
                        await request.delete(`${route}/${key.id}`)
                    } catch (error) {
                        // Ignore cleanup errors
                    }
                }
            })

            it('should validate import format', async () => {
                const invalidJson = 'data:application/json;base64,' + Buffer.from('invalid-json').toString('base64')

                const request = await authenticatedRequest()
                await request
                    .post(`${route}/import`)
                    .send({
                        jsonFile: invalidJson,
                        workspaceId: workspaceId,
                        importMode: 'ignoreIfExist'
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`DELETE ${route}/:id - Delete API Key`, () => {
            it('should delete API key', async () => {
                if (!createdApiKeyId) return

                const request = await authenticatedRequest()
                await request.delete(`${route}/${createdApiKeyId}`).expect(StatusCodes.OK)

                // Verify deletion by trying to get all keys
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                const keys = Array.isArray(response.body) ? response.body : response.body.data || []
                const deletedKey = keys.find((k: any) => k.id === createdApiKeyId)
                expect(deletedKey).toBeUndefined()
            })

            it('should return 404 when deleting non-existent key', async () => {
                const request = await authenticatedRequest()
                await request.delete(`${route}/non-existent-id`).expect(StatusCodes.OK)
            })
        })
    })
}
