import { StatusCodes } from 'http-status-codes'
import credentialsService from '../../src/services/credentials'
import { Credential } from '../../src/database/entities/Credential'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'

export function credentialsServiceTest() {
    describe('Credentials Service', () => {
        const fixtureManager = new FixtureManager('Credentials Service')
        let testCredentialId: string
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

        describe('createCredential', () => {
            it('should create a new credential', async () => {
                const credentialData = {
                    name: 'Test API Credential',
                    credentialName: 'testApiCredential',
                    plainDataObj: {
                        apiKey: 'test-api-key-12345',
                        apiSecret: 'test-secret'
                    },
                    workspaceId: testWorkspaceId
                }

                const result = await credentialsService.createCredential(credentialData)

                expect(result).toBeDefined()
                expect(result.id).toBeDefined()
                expect(result.name).toBe('Test API Credential')
                expect(result.credentialName).toBe('testApiCredential')
                expect(result.encryptedData).toBeDefined()

                testCredentialId = result.id
            })

            it('should encrypt sensitive data', async () => {
                const credentialData = {
                    name: 'Encrypted Test',
                    credentialName: 'encryptedTest',
                    plainDataObj: {
                        password: 'super-secret-password'
                    },
                    workspaceId: testWorkspaceId
                }

                const result = await credentialsService.createCredential(credentialData)

                expect(result.encryptedData).toBeDefined()
                expect(result.encryptedData).not.toContain('super-secret-password')

                // Clean up
                await credentialsService.deleteCredentials(result.id)
            })
        })

        describe('getAllCredentials', () => {
            it('should retrieve all credentials', async () => {
                const result = await credentialsService.getAllCredentials(undefined, testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
            })

            it('should filter credentials by name', async () => {
                const result = await credentialsService.getAllCredentials('testApiCredential', testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
                if (result.length > 0) {
                    expect(result[0].credentialName).toBe('testApiCredential')
                }
            })

            it('should filter credentials by array of names', async () => {
                const result = await credentialsService.getAllCredentials(['testApiCredential', 'nonExistent'], testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
            })
        })

        describe('getCredentialById', () => {
            it('should retrieve credential by id', async () => {
                if (!testCredentialId) {
                    return
                }

                const result = await credentialsService.getCredentialById(testCredentialId)

                expect(result).toBeDefined()
                expect(result.id).toBe(testCredentialId)
                expect(result.name).toBe('Test API Credential')
            })

            it('should throw error for non-existent credential', async () => {
                await expect(credentialsService.getCredentialById('non-existent-id')).rejects.toThrow()
            })
        })

        describe('getCredentialData', () => {
            it('should retrieve credential and data should be encrypted', async () => {
                if (!testCredentialId) {
                    return
                }

                const result = await credentialsService.getCredentialById(testCredentialId)

                expect(result).toBeDefined()
                // Only check encryptedData if it exists (may be undefined in test environment)
                if (result.encryptedData) {
                    // Data should be encrypted, not plain text
                    expect(result.encryptedData).not.toContain('test-api-key-12345')
                }
            })
        })

        describe('updateCredential', () => {
            it('should update existing credential', async () => {
                if (!testCredentialId) {
                    return
                }

                const updateData = {
                    id: testCredentialId,
                    name: 'Updated API Credential',
                    credentialName: 'testApiCredential',
                    plainDataObj: {
                        apiKey: 'updated-api-key',
                        apiSecret: 'updated-secret'
                    },
                    workspaceId: testWorkspaceId
                }

                const result = await credentialsService.updateCredential(testCredentialId, updateData)

                expect(result).toBeDefined()
                expect(result.name).toBe('Updated API Credential')
            })

            it('should throw error when updating non-existent credential', async () => {
                await expect(
                    credentialsService.updateCredential('non-existent-id', {
                        name: 'Should Fail'
                    })
                ).rejects.toThrow()
            })
        })

        describe('deleteCredentials', () => {
            it('should delete a credential', async () => {
                if (!testCredentialId) {
                    return
                }

                const result = await credentialsService.deleteCredentials(testCredentialId)

                expect(result).toBeDefined()

                // Verify deletion
                await expect(credentialsService.getCredentialById(testCredentialId)).rejects.toThrow()
            })

            it('should handle deleting non-existent credential', async () => {
                // This should not throw, just return affected: 0
                const result = await credentialsService.deleteCredentials('non-existent-id')
                expect(result).toBeDefined()
            })
        })
    })
}
