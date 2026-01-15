import documentStoreService from '../../src/services/documentstore'
import { DocumentStore } from '../../src/database/entities/DocumentStore'
import { DocumentStoreFileChunk } from '../../src/database/entities/DocumentStoreFileChunk'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import logger from '../../src/utils/logger'

export function documentStoreServiceTest() {
    describe('DocumentStore Service', () => {
        const fixtureManager = new FixtureManager('DocumentStore Service')
        let testDocStoreId: string
        const testWorkspaceId = BASE_TEST_IDS.workspaceId
        const testOrgId = BASE_TEST_IDS.organizationId

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe('Create DocumentStore', () => {
            it('should create a document store', async () => {
                const newDocStore = new DocumentStore()
                newDocStore.name = 'Test Document Store'
                newDocStore.description = 'Test description'
                newDocStore.status = 'NEW'
                newDocStore.workspaceId = testWorkspaceId
                newDocStore.loaders = JSON.stringify([])
                newDocStore.whereUsed = JSON.stringify([])

                const result = await documentStoreService.createDocumentStore(newDocStore, testOrgId)

                expect(result).toBeDefined()
                expect(result.id).toBeDefined()
                expect(result.name).toBe('Test Document Store')
                expect(result.status).toBe('NEW')

                testDocStoreId = result.id
            })

            it('should create document store with vector store config', async () => {
                const newDocStore = new DocumentStore()
                newDocStore.name = 'Test DocStore with VectorStore'
                newDocStore.description = 'Vector store enabled'
                newDocStore.status = 'NEW'
                newDocStore.workspaceId = testWorkspaceId
                newDocStore.loaders = JSON.stringify([])
                newDocStore.whereUsed = JSON.stringify([])
                newDocStore.vectorStoreConfig = JSON.stringify({
                    name: 'testVectorStore',
                    config: {}
                })
                newDocStore.embeddingConfig = JSON.stringify({
                    name: 'testEmbedding',
                    config: {}
                })

                const result = await documentStoreService.createDocumentStore(newDocStore, testOrgId)

                expect(result).toBeDefined()
                expect(result.vectorStoreConfig).toBeDefined()
                expect(result.embeddingConfig).toBeDefined()
            })
        })

        describe('Get DocumentStores', () => {
            it('should get all document stores', async () => {
                const result = await documentStoreService.getAllDocumentStores(testWorkspaceId)

                expect(result).toBeDefined()
                expect(Array.isArray(result)).toBe(true)
                expect(result.length).toBeGreaterThan(0)
            })

            it('should get document stores with pagination', async () => {
                const result = await documentStoreService.getAllDocumentStores(testWorkspaceId, 1, 10)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('data')
                expect(result).toHaveProperty('total')
                expect(Array.isArray(result.data)).toBe(true)
            })

            it('should get document store by id', async () => {
                if (!testDocStoreId) return

                const result = await documentStoreService.getDocumentStoreById(testDocStoreId)

                expect(result).toBeDefined()
                expect(result.id).toBe(testDocStoreId)
                expect(result.name).toBe('Test Document Store')
            })

            it('should throw error for non-existent document store', async () => {
                try {
                    await documentStoreService.getDocumentStoreById('non-existent-id')
                    expect(true).toBe(false)
                } catch (error: any) {
                    expect(error).toBeDefined()
                    expect(error.message).toContain('not found')
                }
            })
        })

        describe('Update DocumentStore', () => {
            it('should update document store', async () => {
                if (!testDocStoreId) return

                const docStore = await documentStoreService.getDocumentStoreById(testDocStoreId)

                const updatedDocStore = new DocumentStore()
                updatedDocStore.description = 'Updated description'
                updatedDocStore.status = 'SYNC'

                const result = await documentStoreService.updateDocumentStore(docStore, updatedDocStore)

                expect(result).toBeDefined()
                expect(result.description).toBe('Updated description')
                expect(result.status).toBe('SYNC')
            })

            it('should update vector store config', async () => {
                if (!testDocStoreId) return

                const docStore = await documentStoreService.getDocumentStoreById(testDocStoreId)

                const updatedDocStore = new DocumentStore()
                updatedDocStore.vectorStoreConfig = JSON.stringify({
                    name: 'updatedVectorStore',
                    config: { option: 'value' }
                })

                const result = await documentStoreService.updateDocumentStore(docStore, updatedDocStore)

                expect(result).toBeDefined()
                expect(result.vectorStoreConfig).toBeDefined()
                const config = JSON.parse(result.vectorStoreConfig!)
                expect(config.name).toBe('updatedVectorStore')
            })
        })

        describe('DocumentStore File Chunks', () => {
            it('should handle document store without chunks', async () => {
                if (!testDocStoreId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()

                try {
                    await documentStoreService.getDocumentStoreFileChunks(
                        appServer.AppDataSource,
                        testDocStoreId,
                        'all',
                        1
                    )
                } catch (error: any) {
                    // Expected to fail because no chunks exist
                    expect(error).toBeDefined()
                }
            })

            it('should create and retrieve file chunks', async () => {
                if (!testDocStoreId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()

                // Create test loader
                const docStore = await documentStoreService.getDocumentStoreById(testDocStoreId)
                const testLoaderId = 'test-loader-id'

                const loaders = JSON.parse(docStore.loaders || '[]')
                loaders.push({
                    id: testLoaderId,
                    loaderId: 'textFile',
                    loaderName: 'Text File',
                    loaderConfig: {},
                    totalChunks: 1,
                    totalChars: 100,
                    status: 'SYNC'
                })
                docStore.loaders = JSON.stringify(loaders)
                await appServer.AppDataSource.getRepository(DocumentStore).save(docStore)

                // Create test chunk
                const chunk = new DocumentStoreFileChunk()
                chunk.id = 'test-chunk-id'
                chunk.storeId = testDocStoreId
                chunk.docId = testLoaderId
                chunk.chunkNo = 1
                chunk.pageContent = 'Test content for the chunk'
                chunk.metadata = JSON.stringify({ source: 'test' })

                await appServer.AppDataSource.getRepository(DocumentStoreFileChunk).save(chunk)

                // Retrieve chunks
                const result = await documentStoreService.getDocumentStoreFileChunks(
                    appServer.AppDataSource,
                    testDocStoreId,
                    testLoaderId,
                    1
                )

                expect(result).toBeDefined()
                expect(result.chunks).toBeDefined()
                expect(result.chunks.length).toBeGreaterThan(0)
                expect(result.docId).toBe(testLoaderId)
            })
        })

        describe('DocumentStore Loaders', () => {
            it('should delete loader from document store', async () => {
                if (!testDocStoreId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()

                const docStore = await documentStoreService.getDocumentStoreById(testDocStoreId)
                const loaders = JSON.parse(docStore.loaders || '[]')

                if (loaders.length > 0) {
                    const loaderId = loaders[0].id

                    const result = await documentStoreService.deleteLoaderFromDocumentStore(
                        testDocStoreId,
                        loaderId,
                        testOrgId,
                        testWorkspaceId,
                        appServer.usageCacheManager
                    )

                    expect(result).toBeDefined()

                    // Verify loader was removed
                    const updated = await documentStoreService.getDocumentStoreById(testDocStoreId)
                    const updatedLoaders = JSON.parse(updated.loaders || '[]')
                    const found = updatedLoaders.find((l: any) => l.id === loaderId)
                    expect(found).toBeUndefined()
                }
            })

            it('should throw error when deleting non-existent loader', async () => {
                if (!testDocStoreId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()

                try {
                    await documentStoreService.deleteLoaderFromDocumentStore(
                        testDocStoreId,
                        'non-existent-loader',
                        testOrgId,
                        testWorkspaceId,
                        appServer.usageCacheManager
                    )
                    expect(true).toBe(false)
                } catch (error: any) {
                    expect(error).toBeDefined()
                }
            })
        })

        describe('DocumentStore Status', () => {
            it('should handle different status values', async () => {
                const statuses = ['NEW', 'SYNC', 'SYNCING', 'STALE', 'UPSERTING', 'UPSERTED']

                for (const status of statuses) {
                    const newDocStore = new DocumentStore()
                    newDocStore.name = `Test Store - ${status}`
                    newDocStore.description = `Testing ${status} status`
                    newDocStore.status = status as any
                    newDocStore.workspaceId = testWorkspaceId
                    newDocStore.loaders = JSON.stringify([])
                    newDocStore.whereUsed = JSON.stringify([])

                    const result = await documentStoreService.createDocumentStore(newDocStore, testOrgId)

                    expect(result).toBeDefined()
                    expect(result.status).toBe(status)
                }
            })
        })

        describe('DocumentStore WhereUsed', () => {
            it('should get used chatflow names', async () => {
                if (!testDocStoreId) return

                const docStore = await documentStoreService.getDocumentStoreById(testDocStoreId)
                const result = await documentStoreService.getUsedChatflowNames(docStore)

                expect(result).toBeDefined()
                expect(Array.isArray(result)).toBe(true)
            })

            it('should handle empty whereUsed', async () => {
                const newDocStore = new DocumentStore()
                newDocStore.name = 'Test Store - No WhereUsed'
                newDocStore.description = 'Testing empty whereUsed'
                newDocStore.status = 'NEW'
                newDocStore.workspaceId = testWorkspaceId
                newDocStore.loaders = JSON.stringify([])
                newDocStore.whereUsed = JSON.stringify([])

                const created = await documentStoreService.createDocumentStore(newDocStore, testOrgId)
                const result = await documentStoreService.getUsedChatflowNames(created)

                expect(result).toBeDefined()
                expect(result.length).toBe(0)
            })
        })

        // Cleanup after all tests
        afterAll(async () => {
            // Clean up all test document stores
            if (testDocStoreId) {
                try {
                    const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                    const appServer = getRunningExpressApp()

                    await documentStoreService.deleteDocumentStore(
                        testDocStoreId,
                        testOrgId,
                        testWorkspaceId,
                        appServer.usageCacheManager
                    )
                } catch (error) {
                    logger.error({ err: error }, 'Cleanup error')
                }
            }

            // Clean up other test stores
            const allStores = await documentStoreService.getAllDocumentStores(testWorkspaceId)
            const appServer = getRunningExpressApp()

            for (const store of (Array.isArray(allStores) ? allStores : allStores.data || [])) {
                if (store.name.startsWith('Test')) {
                    try {
                        await documentStoreService.deleteDocumentStore(
                            store.id,
                            testOrgId,
                            testWorkspaceId,
                            appServer.usageCacheManager
                        )
                    } catch (error) {
                        // Ignore
                    }
                }
            }
        })
    })
}
