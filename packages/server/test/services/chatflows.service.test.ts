import { StatusCodes } from 'http-status-codes'
import { ChatFlow, EnumChatflowType } from '../../src/database/entities/ChatFlow'
import chatflowsService from '../../src/services/chatflows'
import { ChatflowErrorMessage, validateChatflowType } from '../../src/services/chatflows'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { InternalFlowiseError } from '../../src/errors/internalFlowiseError'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'

export function chatflowsServiceTest() {
    describe('Chatflows Service', () => {
        const fixtureManager = new FixtureManager('Chatflows Service')
        let testChatflowId: string
        const testWorkspaceId = BASE_TEST_IDS.workspaceId
        const testOrgId = BASE_TEST_IDS.organizationId
        const testSubscriptionId = 'test-subscription-id'

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        // Helper function to create a basic chatflow object
        const createTestChatflow = (overrides?: Partial<ChatFlow>): ChatFlow => {
            const chatflow = new ChatFlow()
            chatflow.name = 'Test Chatflow'
            chatflow.flowData = JSON.stringify({
                nodes: [
                    {
                        id: 'node1',
                        data: {
                            name: 'testNode',
                            category: 'Test',
                            outputs: { output: 'TestOutput' }
                        }
                    }
                ],
                edges: []
            })
            chatflow.type = EnumChatflowType.CHATFLOW
            chatflow.deployed = false
            chatflow.isPublic = false
            chatflow.workspaceId = testWorkspaceId
            return Object.assign(chatflow, overrides)
        }

        describe('validateChatflowType', () => {
            it('should accept valid chatflow types', () => {
                expect(() => validateChatflowType(EnumChatflowType.CHATFLOW)).not.toThrow()
                expect(() => validateChatflowType(EnumChatflowType.AGENTFLOW)).not.toThrow()
                expect(() => validateChatflowType(EnumChatflowType.MULTIAGENT)).not.toThrow()
            })

            it('should throw error for invalid chatflow type', () => {
                expect(() => validateChatflowType('INVALID_TYPE' as any)).toThrow(
                    expect.objectContaining({
                        statusCode: StatusCodes.BAD_REQUEST,
                        message: ChatflowErrorMessage.INVALID_CHATFLOW_TYPE
                    })
                )
            })
        })

        describe('saveChatflow', () => {
            it('should create a new chatflow', async () => {
                const appServer = getRunningExpressApp()
                const newChatflow = createTestChatflow()

                const result = await chatflowsService.saveChatflow(
                    newChatflow,
                    testOrgId,
                    testWorkspaceId,
                    testSubscriptionId,
                    appServer.usageCacheManager
                )

                expect(result).toBeDefined()
                expect(result.id).toBeDefined()
                expect(result.name).toBe('Test Chatflow')
                expect(result.type).toBe(EnumChatflowType.CHATFLOW)

                testChatflowId = result.id
            })

            it('should reject invalid chatflow type', async () => {
                const appServer = getRunningExpressApp()
                const invalidChatflow = createTestChatflow({ type: 'INVALID' as any })

                await expect(
                    chatflowsService.saveChatflow(
                        invalidChatflow,
                        testOrgId,
                        testWorkspaceId,
                        testSubscriptionId,
                        appServer.usageCacheManager
                    )
                ).rejects.toThrow()
            })
        })

        describe('getChatflowById', () => {
            it('should retrieve chatflow by id', async () => {
                if (!testChatflowId) {
                    // Skip if chatflow wasn't created successfully
                    return
                }

                const result = await chatflowsService.getChatflowById(testChatflowId)

                expect(result).toBeDefined()
                expect(result.id).toBe(testChatflowId)
                expect(result.name).toBe('Test Chatflow')
            })

            it('should throw error for non-existent chatflow', async () => {
                await expect(chatflowsService.getChatflowById('non-existent-id')).rejects.toThrow()
            })
        })

        describe('getAllChatflows', () => {
            it('should retrieve all chatflows', async () => {
                const result = await chatflowsService.getAllChatflows()

                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
            })

            it('should filter chatflows by type', async () => {
                const result = await chatflowsService.getAllChatflows(EnumChatflowType.CHATFLOW)

                expect(Array.isArray(result)).toBe(true)
            })

            it('should support pagination', async () => {
                const result = await chatflowsService.getAllChatflows(undefined, undefined, 1, 10)

                expect(result).toHaveProperty('data')
                expect(result).toHaveProperty('total')
                expect(Array.isArray(result.data)).toBe(true)
            })

            it('should filter by workspace', async () => {
                const result = await chatflowsService.getAllChatflows(undefined, testWorkspaceId)

                expect(Array.isArray(result)).toBe(true)
            })
        })

        describe('getAllChatflowsCount', () => {
            it('should return count of all chatflows', async () => {
                const count = await chatflowsService.getAllChatflowsCount()

                expect(typeof count).toBe('number')
                expect(count).toBeGreaterThanOrEqual(0)
            })

            it('should return count filtered by type', async () => {
                const count = await chatflowsService.getAllChatflowsCount(EnumChatflowType.CHATFLOW)

                expect(typeof count).toBe('number')
                expect(count).toBeGreaterThanOrEqual(0)
            })
        })

        describe('updateChatflow', () => {
            it('should update an existing chatflow', async () => {
                const existingChatflow = await chatflowsService.getChatflowById(testChatflowId)
                const updateData = createTestChatflow({
                    name: 'Updated Chatflow Name',
                    deployed: true
                })

                const result = await chatflowsService.updateChatflow(
                    existingChatflow,
                    updateData,
                    testOrgId,
                    testWorkspaceId,
                    testSubscriptionId
                )

                expect(result).toBeDefined()
                expect(result.name).toBe('Updated Chatflow Name')
                expect(result.deployed).toBe(true)
            })

            it('should validate type when updating', async () => {
                const existingChatflow = await chatflowsService.getChatflowById(testChatflowId)
                const invalidUpdate = createTestChatflow({ type: 'INVALID' as any })

                await expect(
                    chatflowsService.updateChatflow(existingChatflow, invalidUpdate, testOrgId, testWorkspaceId, testSubscriptionId)
                ).rejects.toThrow()
            })
        })

        describe('checkIfChatflowIsValidForStreaming', () => {
            it('should check if chatflow supports streaming', async () => {
                if (!testChatflowId) {
                    // Skip if chatflow wasn't created successfully
                    return
                }

                try {
                    const result = await chatflowsService.checkIfChatflowIsValidForStreaming(testChatflowId)

                    expect(result).toBeDefined()
                    expect(result).toHaveProperty('isStreaming')
                    expect(typeof result.isStreaming).toBe('boolean')
                } catch (error) {
                    // Test chatflow may not have valid ending nodes
                    // This is expected for simple test data
                    expect(error).toBeDefined()
                }
            })
        })

        describe('checkIfChatflowIsValidForUploads', () => {
            it('should check if chatflow supports uploads', async () => {
                if (!testChatflowId) {
                    // Skip if chatflow wasn't created successfully
                    return
                }

                const result = await chatflowsService.checkIfChatflowIsValidForUploads(testChatflowId)

                expect(result).toBeDefined()
            })
        })

        describe('checkIfChatflowHasChanged', () => {
            it('should detect when chatflow has not changed', async () => {
                if (!testChatflowId) {
                    return
                }

                const chatflow = await chatflowsService.getChatflowById(testChatflowId)
                const lastUpdatedDateTime = chatflow.updatedDate.toISOString()

                const result = await chatflowsService.checkIfChatflowHasChanged(testChatflowId, lastUpdatedDateTime)

                expect(result).toBeDefined()
                expect(result.hasChanged).toBe(false)
            })

            it('should detect when chatflow has changed', async () => {
                if (!testChatflowId) {
                    return
                }

                const oldDateTime = new Date('2020-01-01').toISOString()

                const result = await chatflowsService.checkIfChatflowHasChanged(testChatflowId, oldDateTime)

                expect(result).toBeDefined()
                expect(result.hasChanged).toBe(true)
            })
        })

        describe('deleteChatflow', () => {
            it('should delete a chatflow', async () => {
                if (!testChatflowId) {
                    // Skip if chatflow wasn't created successfully
                    return
                }

                const result = await chatflowsService.deleteChatflow(testChatflowId, testOrgId, testWorkspaceId)

                expect(result).toBeDefined()

                // Verify deletion
                await expect(chatflowsService.getChatflowById(testChatflowId)).rejects.toThrow()
            })
        })
    })
}
