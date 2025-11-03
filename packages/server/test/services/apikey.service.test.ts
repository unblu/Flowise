import { StatusCodes } from 'http-status-codes'
import apikeyService from '../../src/services/apikey'
import { generateAPIKey } from '../../src/utils/apiKey'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'

export function apiKeyServiceTest() {
    describe('API Key Service', () => {
        const fixtureManager = new FixtureManager('API Key Service')
        let testApiKeyId: string
        let testApiKey: string
        const testWorkspaceId = BASE_TEST_IDS.workspaceId

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe('createApiKey', () => {
            it('should create a new API key', async () => {
                const result = await apikeyService.createApiKey('Test Key', testWorkspaceId)

                expect(result).toBeDefined()
                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)

                // Find the newly created key by name since service returns all keys
                const createdKey = result.find((k) => k.keyName === 'Test Key')
                expect(createdKey).toBeDefined()
                expect(createdKey!.keyName).toBe('Test Key')
                expect(createdKey!.apiKey).toBeDefined()
                expect(createdKey!.apiSecret).toBeDefined()

                testApiKeyId = createdKey!.id
                testApiKey = createdKey!.apiKey
            })

            it('should auto-generate valid API key format', async () => {
                const apiKey = generateAPIKey()

                expect(typeof apiKey).toBe('string')
                expect(apiKey.length).toBeGreaterThan(0)
            })
        })

        describe('getAllApiKeys', () => {
            it('should retrieve all API keys', async () => {
                const result = await apikeyService.getAllApiKeys(testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
            })

            it('should support pagination', async () => {
                const result = await apikeyService.getAllApiKeys(testWorkspaceId, false, 1, 10)

                expect(result).toHaveProperty('data')
                expect(result).toHaveProperty('total')
                expect(Array.isArray(result.data)).toBe(true)
            })

            it('should auto-create key if none exist and flag is true', async () => {
                // Save existing keys
                const existingKeys = await apikeyService.getAllApiKeys(testWorkspaceId, false)
                const savedKeys = Array.isArray(existingKeys) ? [...existingKeys] : []

                // Delete all existing keys for the test
                if (Array.isArray(existingKeys)) {
                    for (const key of existingKeys) {
                        await apikeyService.deleteApiKey(key.id, testWorkspaceId)
                    }
                }

                // Now test auto-creation
                const result = await apikeyService.getAllApiKeys(testWorkspaceId, true)

                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
                expect(result[0].keyName).toBe('DefaultKey')

                // Clean up the auto-created key
                await apikeyService.deleteApiKey(result[0].id, testWorkspaceId)

                // Restore original test key for subsequent tests
                const restoredKeys = await apikeyService.createApiKey('Test Key', testWorkspaceId)
                if (restoredKeys && restoredKeys.length > 0) {
                    testApiKeyId = restoredKeys[0].id
                    testApiKey = restoredKeys[0].apiKey
                }
            })
        })

        describe('getApiKey', () => {
            it('should retrieve API key by key string', async () => {
                const result = await apikeyService.getApiKey(testApiKey)

                expect(result).toBeDefined()
                expect(result?.apiKey).toBe(testApiKey)
                expect(result?.id).toBe(testApiKeyId)
            })

            it('should return undefined for non-existent key', async () => {
                const result = await apikeyService.getApiKey('non-existent-key')

                expect(result).toBeUndefined()
            })
        })

        describe('getApiKeyById', () => {
            it('should retrieve API key by id', async () => {
                const result = await apikeyService.getApiKeyById(testApiKeyId)

                expect(result).toBeDefined()
                expect(result?.id).toBe(testApiKeyId)
            })

            it('should return undefined for non-existent id', async () => {
                const result = await apikeyService.getApiKeyById('non-existent-id')

                expect(result).toBeUndefined()
            })
        })

        describe('updateApiKey', () => {
            it('should update API key name', async () => {
                if (!testApiKeyId) {
                    return
                }

                const result = await apikeyService.updateApiKey(testApiKeyId, 'Updated Key Name', testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
                const updatedKey = result.find((k) => k.id === testApiKeyId)
                expect(updatedKey).toBeDefined()
                expect(updatedKey?.keyName).toBe('Updated Key Name')
            })

            it('should throw error when updating non-existent key', async () => {
                await expect(apikeyService.updateApiKey('non-existent-id', 'New Name', testWorkspaceId)).rejects.toThrow()
            })
        })

        describe('verifyApiKey', () => {
            it('should verify valid API key', async () => {
                if (!testApiKey) {
                    return
                }

                const result = await apikeyService.verifyApiKey(testApiKey)

                expect(result).toBe('OK')
            })

            it('should reject invalid API key', async () => {
                await expect(apikeyService.verifyApiKey('invalid-key')).rejects.toThrow()
            })
        })

        describe('importKeys', () => {
            it('should import keys with ignoreIfExist mode', async () => {
                const keysToImport = [
                    {
                        id: 'imported-key-1',
                        keyName: 'Imported Key 1',
                        apiKey: 'test-api-key-1',
                        apiSecret: 'test-secret-1',
                        createdAt: new Date().toISOString()
                    }
                ]

                const jsonFile = 'data:application/json;base64,' + Buffer.from(JSON.stringify(keysToImport)).toString('base64')

                const result = await apikeyService.importKeys({
                    jsonFile,
                    workspaceId: testWorkspaceId,
                    importMode: 'ignoreIfExist'
                })

                expect(Array.isArray(result)).toBe(true)
                const importedKey = result.find((k) => k.keyName === 'Imported Key 1')
                expect(importedKey).toBeDefined()

                // Clean up
                if (importedKey) {
                    await apikeyService.deleteApiKey(importedKey.id, testWorkspaceId)
                }
            })

            it('should reject invalid import format', async () => {
                const invalidJson = 'data:application/json;base64,' + Buffer.from('not-an-array').toString('base64')

                await expect(
                    apikeyService.importKeys({
                        jsonFile: invalidJson,
                        workspaceId: testWorkspaceId,
                        importMode: 'ignoreIfExist'
                    })
                ).rejects.toThrow()
            })

            it('should reject invalid dataURI format', async () => {
                await expect(
                    apikeyService.importKeys({
                        jsonFile: 'invalid:format,data',
                        workspaceId: testWorkspaceId,
                        importMode: 'ignoreIfExist'
                    })
                ).rejects.toThrow(
                    expect.objectContaining({
                        message: expect.stringContaining('Invalid dataURI')
                    })
                )
            })

            it('should validate required fields in imported keys', async () => {
                const invalidKey = [
                    {
                        keyName: 'Missing Fields'
                        // missing required fields: apiKey, apiSecret, createdAt, id
                    }
                ]

                const jsonFile = 'data:application/json;base64,' + Buffer.from(JSON.stringify(invalidKey)).toString('base64')

                await expect(
                    apikeyService.importKeys({
                        jsonFile,
                        workspaceId: testWorkspaceId,
                        importMode: 'ignoreIfExist'
                    })
                ).rejects.toThrow()
            })
        })

        describe('deleteApiKey', () => {
            it('should delete an API key', async () => {
                if (!testApiKeyId) {
                    return
                }

                const result = await apikeyService.deleteApiKey(testApiKeyId, testWorkspaceId)

                expect(result).toBeDefined()

                // Verify deletion
                const deletedKey = await apikeyService.getApiKeyById(testApiKeyId)
                expect(deletedKey).toBeUndefined()
            })
        })
    })
}
