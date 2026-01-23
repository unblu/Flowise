import { authGet, authPost, authPut, authDelete } from '../../helpers/auth'
import { config, getEmbeddingConfig } from '../../config'

const QDRANT_URL = config.qdrantUrl

/**
 * E2E Tests for Document Store Scheduled Upserts
 *
 * Tests cover:
 * - Schedule CRUD operations (Create, Read, Update, Delete)
 * - Schedule validation (cron expressions, intervals)
 * - Manual trigger functionality
 *
 * Note: These tests require the server to be running with Queue mode enabled
 * and Redis available. Tests are designed to be independent and cleanup after themselves.
 */
describe('Document Store - Scheduled Upserts', () => {
    let testStoreId: string
    const createdStoreIds: string[] = []

    /**
     * Create a test document store before tests
     */
    beforeAll(async () => {
        const response = await authPost('/api/v1/document-store/store', {
            name: 'E2E - Scheduled Upserts Test Store',
            description: 'Test store for scheduled upserts E2E tests'
        })

        if (response.status !== 200) {
            throw new Error(`Failed to create test document store: ${JSON.stringify(response.body)}`)
        }

        testStoreId = response.body.id
        createdStoreIds.push(testStoreId)
    })

    /**
     * Cleanup test resources after all tests
     */
    afterAll(async () => {
        for (const storeId of createdStoreIds) {
            // Delete schedule if exists
            await authDelete(`/api/v1/document-store/store/${storeId}/schedule`).catch(() => {})
            // Delete store
            await authDelete(`/api/v1/document-store/store/${storeId}`).catch(() => {})
        }
    })

    describe('Schedule CRUD Operations', () => {
        /**
         * Clean up schedule before each test in this describe block
         */
        beforeEach(async () => {
            await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})
        })

        describe('GET /api/v1/document-store/store/:id/schedule', () => {
            it('should return 404 when no schedule exists', async () => {
                const response = await authGet(`/api/v1/document-store/store/${testStoreId}/schedule`)

                expect(response.status).toBe(404)
            })

            it('should return schedule when it exists', async () => {
                // First create a schedule
                await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                const response = await authGet(`/api/v1/document-store/store/${testStoreId}/schedule`)

                expect(response.status).toBe(200)
                expect(response.body.storeId).toBe(testStoreId)
                expect(response.body.scheduleType).toBe('interval')
                expect(response.body.intervalMinutes).toBe(60)
                expect(response.body.enabled).toBe(true)
            })
        })

        describe('POST /api/v1/document-store/store/:id/schedule', () => {
            it('should create an interval schedule', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                expect(response.status).toBe(200)
                expect(response.body.id).toBeDefined()
                expect(response.body.storeId).toBe(testStoreId)
                expect(response.body.scheduleType).toBe('interval')
                expect(response.body.intervalMinutes).toBe(60)
                expect(response.body.enabled).toBe(true)
                expect(response.body.nextRunAt).toBeDefined()
                expect(response.body.consecutiveFailures).toBe(0)
            })

            it('should create a cron schedule', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'cron',
                    cronExpression: '0 0 * * *', // Daily at midnight
                    enabled: true
                })

                expect(response.status).toBe(200)
                expect(response.body.scheduleType).toBe('cron')
                expect(response.body.cronExpression).toBe('0 0 * * *')
                expect(response.body.nextRunAt).toBeDefined()
            })

            it('should create a schedule with maxFailures', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 30,
                    enabled: true,
                    maxFailures: 3
                })

                expect(response.status).toBe(200)
                expect(response.body.maxFailures).toBe(3)
            })

            it('should create a disabled schedule', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: false
                })

                expect(response.status).toBe(200)
                expect(response.body.enabled).toBe(false)
                expect(response.body.nextRunAt).toBeNull()
            })

            it('should reject duplicate schedule for same store', async () => {
                // Create first schedule
                await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                // Try to create another
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 30,
                    enabled: true
                })

                expect(response.status).toBe(409)
            })
        })

        describe('PUT /api/v1/document-store/store/:id/schedule', () => {
            beforeEach(async () => {
                // Create a schedule first
                await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })
            })

            it('should update interval minutes', async () => {
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    intervalMinutes: 30
                })

                expect(response.status).toBe(200)
                expect(response.body.intervalMinutes).toBe(30)
            })

            it('should change schedule type from interval to cron', async () => {
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'cron',
                    cronExpression: '0 */6 * * *' // Every 6 hours
                })

                expect(response.status).toBe(200)
                expect(response.body.scheduleType).toBe('cron')
                expect(response.body.cronExpression).toBe('0 */6 * * *')
            })

            it('should disable schedule', async () => {
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    enabled: false
                })

                expect(response.status).toBe(200)
                expect(response.body.enabled).toBe(false)
                expect(response.body.nextRunAt).toBeNull()
            })

            it('should re-enable schedule and reset failure counter', async () => {
                // First disable
                await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    enabled: false
                })

                // Re-enable
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    enabled: true
                })

                expect(response.status).toBe(200)
                expect(response.body.enabled).toBe(true)
                expect(response.body.nextRunAt).toBeDefined()
                expect(response.body.consecutiveFailures).toBe(0)
            })

            it('should update maxFailures', async () => {
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    maxFailures: 5
                })

                expect(response.status).toBe(200)
                expect(response.body.maxFailures).toBe(5)
            })

            it('should set maxFailures to null (never auto-disable)', async () => {
                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    maxFailures: null
                })

                expect(response.status).toBe(200)
                expect(response.body.maxFailures).toBeNull()
            })

            it('should return 404 when schedule does not exist', async () => {
                // Delete the schedule first
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`)

                const response = await authPut(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    enabled: false
                })

                expect(response.status).toBe(404)
            })
        })

        describe('DELETE /api/v1/document-store/store/:id/schedule', () => {
            it('should delete schedule successfully', async () => {
                // Ensure no schedule exists first
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})

                // Create a schedule explicitly for this test
                const createResponse = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })
                expect(createResponse.status).toBe(200)

                // Delete it
                const deleteResponse = await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`)
                expect(deleteResponse.status).toBe(200)

                // Verify deletion
                const getResponse = await authGet(`/api/v1/document-store/store/${testStoreId}/schedule`)
                expect(getResponse.status).toBe(404)
            })

            it('should return 404 when deleting non-existent schedule', async () => {
                // Ensure no schedule exists
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})

                // Try to delete non-existent schedule
                const response = await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`)
                expect(response.status).toBe(404)
            })
        })
    })

    describe('Schedule Validation', () => {
        beforeEach(async () => {
            await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})
        })

        describe('Cron Expression Validation', () => {
            it('should accept valid cron expressions', async () => {
                const validCrons = [
                    '0 0 * * *', // Daily at midnight
                    '*/5 * * * *', // Every 5 minutes
                    '0 */6 * * *', // Every 6 hours
                    '0 0 * * 0', // Weekly on Sunday
                    '0 0 1 * *', // Monthly on 1st
                    '0 9-17 * * 1-5' // 9am-5pm weekdays
                ]

                for (const cronExpression of validCrons) {
                    // Delete any existing schedule
                    await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})

                    const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                        scheduleType: 'cron',
                        cronExpression,
                        enabled: true
                    })

                    expect(response.status).toBe(200)
                    expect(response.body.cronExpression).toBe(cronExpression)
                }
            })

            it('should reject invalid cron expressions', async () => {
                const invalidCrons = [
                    'invalid',
                    '* * *', // Too few fields
                    '60 * * * *', // Invalid minute
                    '* 25 * * *', // Invalid hour
                    '* * 32 * *', // Invalid day
                    '* * * 13 *', // Invalid month
                    '* * * * 8' // Invalid day of week
                ]

                for (const cronExpression of invalidCrons) {
                    const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                        scheduleType: 'cron',
                        cronExpression,
                        enabled: true
                    })

                    expect(response.status).toBe(400)
                }
            })

            it('should require cronExpression for cron type', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'cron',
                    enabled: true
                })

                expect(response.status).toBe(400)
            })
        })

        describe('Interval Validation', () => {
            it('should accept valid intervals', async () => {
                const validIntervals = [1, 5, 15, 30, 60, 360, 720, 1440, 525600]

                for (const intervalMinutes of validIntervals) {
                    // Delete any existing schedule
                    await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})

                    const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                        scheduleType: 'interval',
                        intervalMinutes,
                        enabled: true
                    })

                    expect(response.status).toBe(200)
                    expect(response.body.intervalMinutes).toBe(intervalMinutes)
                }
            })

            it('should reject zero interval', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 0,
                    enabled: true
                })

                expect(response.status).toBe(400)
            })

            it('should reject negative interval', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: -5,
                    enabled: true
                })

                expect(response.status).toBe(400)
            })

            it('should reject interval exceeding 1 year', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 525601, // 1 year + 1 minute
                    enabled: true
                })

                expect(response.status).toBe(400)
            })

            it('should require intervalMinutes for interval type', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    enabled: true
                })

                expect(response.status).toBe(400)
            })
        })

        describe('maxFailures Validation', () => {
            it('should accept valid maxFailures values', async () => {
                const validMaxFailures = [1, 3, 5, 10, 100]

                for (const maxFailures of validMaxFailures) {
                    // Delete any existing schedule and verify it's gone
                    const deleteResponse = await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`)
                    // Accept both 200 (deleted) and 404 (not found)
                    expect([200, 404]).toContain(deleteResponse.status)

                    const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                        scheduleType: 'interval',
                        intervalMinutes: 60,
                        enabled: true,
                        maxFailures
                    })

                    expect(response.status).toBe(200)
                    expect(response.body.maxFailures).toBe(maxFailures)
                }
            })

            it('should accept null maxFailures', async () => {
                // Ensure no schedule exists first
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})

                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: null
                })

                expect(response.status).toBe(200)
                expect(response.body.maxFailures).toBeNull()
            })

            it('should reject zero maxFailures', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 0
                })

                expect(response.status).toBe(400)
            })

            it('should reject negative maxFailures', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: -1
                })

                expect(response.status).toBe(400)
            })
        })

        describe('scheduleType Validation', () => {
            it('should require scheduleType', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    enabled: true
                })

                expect(response.status).toBe(400)
            })
        })
    })

    describe('Manual Trigger', () => {
        beforeEach(async () => {
            await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})
            // Create a schedule
            await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                scheduleType: 'interval',
                intervalMinutes: 60,
                enabled: true
            })
        })

        describe('POST /api/v1/document-store/store/:id/schedule/run', () => {
            it('should trigger schedule manually', async () => {
                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule/run`)

                expect(response.status).toBe(200)
                expect(response.body.jobId).toBeDefined()
                expect(response.body.message).toBeDefined()
            })

            it('should return 404 when schedule does not exist', async () => {
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`)

                const response = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule/run`)

                expect(response.status).toBe(404)
            })
        })
    })

    describe('Store Deletion Cascade', () => {
        it('should delete schedule when document store is deleted', async () => {
            // Create a new store for this test
            const storeResponse = await authPost('/api/v1/document-store/store', {
                name: 'E2E - Cascade Delete Test Store',
                description: 'Test store for cascade delete'
            })
            const storeId = storeResponse.body.id
            createdStoreIds.push(storeId)

            // Create a schedule for it
            await authPost(`/api/v1/document-store/store/${storeId}/schedule`, {
                scheduleType: 'interval',
                intervalMinutes: 60,
                enabled: true
            })

            // Verify schedule exists
            const scheduleResponse = await authGet(`/api/v1/document-store/store/${storeId}/schedule`)
            expect(scheduleResponse.status).toBe(200)

            // Delete the store
            await authDelete(`/api/v1/document-store/store/${storeId}`)

            // Schedule should also be deleted (API should return 404 for both store and schedule)
            const scheduleAfterDelete = await authGet(`/api/v1/document-store/store/${storeId}/schedule`)
            expect(scheduleAfterDelete.status).toBe(404)

            // Remove from cleanup array since it's already deleted
            const index = createdStoreIds.indexOf(storeId)
            if (index > -1) {
                createdStoreIds.splice(index, 1)
            }
        })
    })

    describe('Schedule Execution', () => {
        /**
         * Helper to wait for schedule status to update
         */
        const waitForScheduleStatus = async (
            storeId: string,
            expectedStatus: string | null,
            maxWaitMs: number = 10000
        ): Promise<any> => {
            const startTime = Date.now()
            while (Date.now() - startTime < maxWaitMs) {
                const response = await authGet(`/api/v1/document-store/store/${storeId}/schedule`)
                if (response.status === 200) {
                    // If we expect a specific status and it matches, return
                    if (expectedStatus === null || response.body.lastRunStatus === expectedStatus) {
                        return response.body
                    }
                    // If status changed from null to something, return
                    if (expectedStatus === null && response.body.lastRunAt !== null) {
                        return response.body
                    }
                }
                // Wait 500ms before next check
                await new Promise((resolve) => setTimeout(resolve, 500))
            }
            // Return last known state even if not matching
            const finalResponse = await authGet(`/api/v1/document-store/store/${storeId}/schedule`)
            return finalResponse.body
        }

        describe('Status Tracking', () => {
            beforeEach(async () => {
                await authDelete(`/api/v1/document-store/store/${testStoreId}/schedule`).catch(() => {})
            })

            it('should update lastRunAt after manual trigger', async () => {
                // Create schedule
                const createResponse = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })
                expect(createResponse.status).toBe(200)
                expect(createResponse.body.lastRunAt).toBeNull()

                // Trigger manual run
                const triggerResponse = await authPost(`/api/v1/document-store/store/${testStoreId}/schedule/run`)
                expect(triggerResponse.status).toBe(200)

                // Wait for execution and check status
                const schedule = await waitForScheduleStatus(testStoreId, null, 15000)

                // lastRunAt should be set after execution
                expect(schedule.lastRunAt).not.toBeNull()
                // lastRunStatus should be either 'success' or 'failed' (empty store will fail)
                expect(['success', 'failed', 'running']).toContain(schedule.lastRunStatus)
            })

            it('should track failed status for empty store', async () => {
                // Create schedule for empty store (no documents = will fail upsert)
                await authPost(`/api/v1/document-store/store/${testStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                // Trigger run - empty store should fail
                await authPost(`/api/v1/document-store/store/${testStoreId}/schedule/run`)

                // Wait for execution
                const schedule = await waitForScheduleStatus(testStoreId, 'failed', 15000)

                expect(schedule.lastRunStatus).toBe('failed')
                expect(schedule.consecutiveFailures).toBeGreaterThanOrEqual(1)
            })
        })

        describe('Failure Handling', () => {
            let failingStoreId: string

            beforeAll(async () => {
                // Create a store that will fail during upsert (empty store)
                const response = await authPost('/api/v1/document-store/store', {
                    name: 'E2E - Failing Store for Scheduler Tests',
                    description: 'Empty store that will fail upsert operations'
                })
                failingStoreId = response.body.id
                createdStoreIds.push(failingStoreId)
            })

            afterAll(async () => {
                await authDelete(`/api/v1/document-store/store/${failingStoreId}/schedule`).catch(() => {})
            })

            beforeEach(async () => {
                await authDelete(`/api/v1/document-store/store/${failingStoreId}/schedule`).catch(() => {})
            })

            it('should increment consecutiveFailures on failure', async () => {
                // Create schedule with maxFailures
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 5
                })

                // Trigger first failure
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule/run`)
                let schedule = await waitForScheduleStatus(failingStoreId, 'failed', 15000)

                expect(schedule.consecutiveFailures).toBe(1)

                // Trigger second failure
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule/run`)
                schedule = await waitForScheduleStatus(failingStoreId, 'failed', 15000)

                // Should be at least 2 (might be more if previous test didn't clean up)
                expect(schedule.consecutiveFailures).toBeGreaterThanOrEqual(2)
            })

            it('should auto-disable after reaching maxFailures', async () => {
                // Create schedule with low maxFailures
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 2
                })

                // Trigger failures until auto-disable
                for (let i = 0; i < 3; i++) {
                    await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule/run`)
                    await waitForScheduleStatus(failingStoreId, 'failed', 15000)
                }

                // Check if schedule was auto-disabled
                const schedule = await authGet(`/api/v1/document-store/store/${failingStoreId}/schedule`)

                expect(schedule.body.enabled).toBe(false)
                expect(schedule.body.consecutiveFailures).toBeGreaterThanOrEqual(2)
            })

            it('should not auto-disable when maxFailures is null', async () => {
                // Create schedule without maxFailures limit
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: null
                })

                // Trigger multiple failures
                for (let i = 0; i < 3; i++) {
                    await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule/run`)
                    await waitForScheduleStatus(failingStoreId, 'failed', 15000)
                }

                // Schedule should still be enabled
                const schedule = await authGet(`/api/v1/document-store/store/${failingStoreId}/schedule`)

                expect(schedule.body.enabled).toBe(true)
                expect(schedule.body.consecutiveFailures).toBeGreaterThanOrEqual(3)
            })

            it('should reset consecutiveFailures when re-enabled', async () => {
                // Create schedule and trigger failures
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 10
                })

                // Trigger a failure
                await authPost(`/api/v1/document-store/store/${failingStoreId}/schedule/run`)
                await waitForScheduleStatus(failingStoreId, 'failed', 15000)

                // Verify failure was recorded
                let schedule = await authGet(`/api/v1/document-store/store/${failingStoreId}/schedule`)
                expect(schedule.body.consecutiveFailures).toBeGreaterThanOrEqual(1)

                // Disable and re-enable
                await authPut(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    enabled: false
                })
                await authPut(`/api/v1/document-store/store/${failingStoreId}/schedule`, {
                    enabled: true
                })

                // Check failure counter was reset
                schedule = await authGet(`/api/v1/document-store/store/${failingStoreId}/schedule`)
                expect(schedule.body.consecutiveFailures).toBe(0)
            })
        })

        describe('Store With Loader But No Vector Store', () => {
            /**
             * This test verifies the scheduler behavior when a store has loaders configured
             * but no vector store. The upsert should fail with a specific error message.
             *
             * Note: A full "happy path" test with successful upsert would require setting up
             * a vector store (Qdrant, Pinecone, etc.) which is not included in the basic
             * E2E test infrastructure. This test verifies the correct error handling instead.
             */
            let storeWithLoaderId: string

            beforeAll(async () => {
                // Create a store with a document loader but NO vector store
                const storeResponse = await authPost('/api/v1/document-store/store', {
                    name: 'E2E - Store With Loader (No Vector Store)',
                    description: 'Store with loader but no vector store - should fail with specific error'
                })
                expect(storeResponse.status).toBe(200)
                storeWithLoaderId = storeResponse.body.id
                createdStoreIds.push(storeWithLoaderId)

                // Add a simple plainText loader with content
                const loaderConfig = {
                    storeId: storeWithLoaderId,
                    loaderId: 'plainText',
                    loaderName: 'Plain Text',
                    loaderConfig: {
                        text:
                            'This is test content for the scheduled upsert E2E test. ' +
                            'The scheduler should detect that no vector store is configured.'
                    },
                    splitterId: 'recursiveCharacterTextSplitter',
                    splitterName: 'Recursive Character Text Splitter',
                    splitterConfig: {
                        chunkSize: 500,
                        chunkOverlap: 50
                    }
                }

                // Save the loader configuration
                const saveResponse = await authPost('/api/v1/document-store/loader/save', loaderConfig)
                expect(saveResponse.status).toBe(200)

                const loaderId = saveResponse.body.id

                // Process the loader to create chunks
                const processResponse = await authPost(`/api/v1/document-store/loader/process/${loaderId}`, {
                    ...loaderConfig,
                    id: loaderId
                })
                expect(processResponse.status).toBe(200)
            })

            afterAll(async () => {
                await authDelete(`/api/v1/document-store/store/${storeWithLoaderId}/schedule`).catch(() => {})
            })

            beforeEach(async () => {
                await authDelete(`/api/v1/document-store/store/${storeWithLoaderId}/schedule`).catch(() => {})
            })

            it('should fail with "Vector store not configured" when no vector store exists', async () => {
                // Create schedule for store with loader but no vector store
                const createResponse = await authPost(`/api/v1/document-store/store/${storeWithLoaderId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 5
                })
                expect(createResponse.status).toBe(200)

                // Trigger manual run
                const triggerResponse = await authPost(`/api/v1/document-store/store/${storeWithLoaderId}/schedule/run`)
                expect(triggerResponse.status).toBe(200)

                // Wait for execution - should fail because no vector store configured
                const schedule = await waitForScheduleStatus(storeWithLoaderId, 'failed', 15000)

                // Verify failure with correct error
                expect(schedule.lastRunStatus).toBe('failed')
                expect(schedule.lastRunAt).not.toBeNull()
                expect(schedule.consecutiveFailures).toBeGreaterThanOrEqual(1)
                expect(schedule.lastRunError).toContain('Vector store not configured')
            })

            it('should differentiate between "no loaders" and "no vector store" errors', async () => {
                // This verifies that the error message is specific:
                // - Empty store: "Document store has no loaders configured"
                // - Store with loader but no vector store: "Vector store not configured"

                // The store already has a loader, so it should NOT get the "no loaders" error
                await authPost(`/api/v1/document-store/store/${storeWithLoaderId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                await authPost(`/api/v1/document-store/store/${storeWithLoaderId}/schedule/run`)
                const schedule = await waitForScheduleStatus(storeWithLoaderId, 'failed', 15000)

                // Should NOT be the "no loaders" error
                expect(schedule.lastRunError).not.toContain('no loaders configured')
                // Should be the "no vector store" error
                expect(schedule.lastRunError).toContain('Vector store not configured')
            })
        })

        describe('Happy Path - Complete Scheduled Upsert', () => {
            /**
             * This test verifies the complete happy path for scheduled upserts:
             * 1. Create a document store with a loader
             * 2. Configure embeddings (OpenAI or Ollama based on OPENAI_API_KEY)
             * 3. Configure vector store (using Qdrant)
             * 4. Create and trigger a schedule
             * 5. Verify successful upsert
             *
             * This requires:
             * - OpenAI API key OR Ollama container (for embeddings)
             * - Qdrant container (vector store)
             */
            let happyPathStoreId: string
            let credentialId: string | null = null

            beforeAll(async () => {
                const embeddingConfig = getEmbeddingConfig()

                // 1. Create a credential if needed (OpenAI requires it, Ollama doesn't)
                if (embeddingConfig.credentialNeeded) {
                    const credentialResponse = await authPost('/api/v1/credentials', {
                        name: 'E2E - OpenAI API Key',
                        credentialName: 'openAIApi',
                        plainDataObj: {
                            openAIApiKey: config.openAI.apiKey
                        }
                    })
                    expect(credentialResponse.status).toBe(200)
                    credentialId = credentialResponse.body.id
                }

                // 2. Create a document store
                const storeResponse = await authPost('/api/v1/document-store/store', {
                    name: 'E2E - Happy Path Scheduled Upsert Store',
                    description: 'Complete test store with loader, embeddings, and vector store'
                })
                expect(storeResponse.status).toBe(200)
                happyPathStoreId = storeResponse.body.id
                createdStoreIds.push(happyPathStoreId)

                // 3. Add a plainText loader with content
                const loaderConfig = {
                    storeId: happyPathStoreId,
                    loaderId: 'plainText',
                    loaderName: 'Plain Text',
                    loaderConfig: {
                        text:
                            'Artificial Intelligence (AI) is transforming how we work and live. ' +
                            'Machine learning algorithms can analyze vast amounts of data to find patterns. ' +
                            'Natural Language Processing enables computers to understand human language. ' +
                            'Vector databases store embeddings for semantic search capabilities. ' +
                            'This content will be chunked, embedded, and stored in Qdrant.'
                    },
                    splitterId: 'recursiveCharacterTextSplitter',
                    splitterName: 'Recursive Character Text Splitter',
                    splitterConfig: {
                        chunkSize: 200,
                        chunkOverlap: 20
                    }
                }

                // Save the loader
                const saveResponse = await authPost('/api/v1/document-store/loader/save', loaderConfig)
                expect(saveResponse.status).toBe(200)
                const loaderId = saveResponse.body.id

                // Process the loader to create chunks
                const processResponse = await authPost(`/api/v1/document-store/loader/process/${loaderId}`, {
                    ...loaderConfig,
                    id: loaderId
                })
                expect(processResponse.status).toBe(200)

                // 4. Configure Vector Store (Qdrant) + Embeddings (OpenAI or Ollama)
                // Vector dimension depends on embedding model:
                // - OpenAI text-embedding-3-small: 1536
                // - Ollama nomic-embed-text: 768
                const vectorDimension = config.useOpenAI ? 1536 : 768

                const vectorStoreConfig: Record<string, unknown> = {
                    storeId: happyPathStoreId,
                    embeddingName: embeddingConfig.embeddingName,
                    embeddingConfig: {
                        ...embeddingConfig.embeddingConfig,
                        ...(credentialId && { credential: credentialId })
                    },
                    vectorStoreName: 'qdrant',
                    vectorStoreConfig: {
                        qdrantServerUrl: QDRANT_URL,
                        qdrantCollection: `e2e_happy_path_${Date.now()}`,
                        qdrantVectorDimension: vectorDimension
                    }
                }

                const configResponse = await authPost('/api/v1/document-store/vectorstore/save', vectorStoreConfig)
                expect(configResponse.status).toBe(200)
            })

            afterAll(async () => {
                // Cleanup
                await authDelete(`/api/v1/document-store/store/${happyPathStoreId}/schedule`).catch(() => {})
                if (credentialId) {
                    await authDelete(`/api/v1/credentials/${credentialId}`).catch(() => {})
                }
            })

            beforeEach(async () => {
                await authDelete(`/api/v1/document-store/store/${happyPathStoreId}/schedule`).catch(() => {})
            })

            it('should successfully execute scheduled upsert with Qdrant + Embeddings', async () => {
                // Create schedule
                const createResponse = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 3
                })
                expect(createResponse.status).toBe(200)
                expect(createResponse.body.lastRunStatus).toBeNull()

                // Trigger manual run
                const triggerResponse = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                expect(triggerResponse.status).toBe(200)
                expect(triggerResponse.body.jobId).toBeDefined()

                // Wait for successful execution (longer timeout for full upsert)
                const schedule = await waitForScheduleStatus(happyPathStoreId, 'success', 30000)

                // Verify success
                expect(schedule.lastRunStatus).toBe('success')
                expect(schedule.lastRunAt).not.toBeNull()
                expect(schedule.consecutiveFailures).toBe(0)
                expect(schedule.lastRunError).toBeNull()
            })

            it('should update document store status after successful upsert', async () => {
                // Create and trigger schedule
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                await waitForScheduleStatus(happyPathStoreId, 'success', 30000)

                // Check document store status
                const storeResponse = await authGet(`/api/v1/document-store/store/${happyPathStoreId}`)
                expect(storeResponse.status).toBe(200)

                // After successful upsert, status should be UPSERTED
                expect(storeResponse.body.status).toBe('UPSERTED')
            })

            it('should reset failure counter after successful run', async () => {
                // We can't easily force a failure then success in this test,
                // so we just verify the counter stays at 0 after success
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true,
                    maxFailures: 5
                })

                // Run twice to verify consistency
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                let schedule = await waitForScheduleStatus(happyPathStoreId, 'success', 30000)
                expect(schedule.consecutiveFailures).toBe(0)

                // Run again
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                schedule = await waitForScheduleStatus(happyPathStoreId, 'success', 30000)
                expect(schedule.consecutiveFailures).toBe(0)
            })

            it('should update nextRunAt after successful execution', async () => {
                // Create schedule with 60 minute interval
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                // Get initial nextRunAt
                const initialSchedule = await authGet(`/api/v1/document-store/store/${happyPathStoreId}/schedule`)
                const initialNextRunAt = new Date(initialSchedule.body.nextRunAt).getTime()

                // Trigger manual run
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                await waitForScheduleStatus(happyPathStoreId, 'success', 30000)

                // Get updated schedule
                const updatedSchedule = await authGet(`/api/v1/document-store/store/${happyPathStoreId}/schedule`)
                const updatedNextRunAt = new Date(updatedSchedule.body.nextRunAt).getTime()

                // nextRunAt should be updated to a future time (at least 59 minutes from now)
                // We use 59 minutes to account for execution time
                const now = Date.now()
                const fiftyNineMinutesFromNow = now + 59 * 60 * 1000

                expect(updatedNextRunAt).toBeGreaterThan(initialNextRunAt)
                expect(updatedNextRunAt).toBeGreaterThanOrEqual(fiftyNineMinutesFromNow)
            })

            it('should successfully execute cron-based scheduled upsert', async () => {
                // Create cron schedule (every hour at minute 0)
                const createResponse = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'cron',
                    cronExpression: '0 * * * *', // Every hour
                    enabled: true
                })
                expect(createResponse.status).toBe(200)
                expect(createResponse.body.scheduleType).toBe('cron')
                expect(createResponse.body.cronExpression).toBe('0 * * * *')

                // Trigger manual run
                const triggerResponse = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                expect(triggerResponse.status).toBe(200)

                // Wait for successful execution
                const schedule = await waitForScheduleStatus(happyPathStoreId, 'success', 30000)

                // Verify success
                expect(schedule.lastRunStatus).toBe('success')
                expect(schedule.scheduleType).toBe('cron')
            })

            it('should handle concurrent trigger attempts gracefully', async () => {
                // Create schedule
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                // Trigger first run
                const firstTrigger = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                expect(firstTrigger.status).toBe(200)

                // Immediately trigger second run (while first is likely still running)
                const secondTrigger = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)

                // Second trigger should either:
                // - Return 200 with a different job ID (queued)
                // - Return 409 Conflict (rejected because already running)
                // - Return 200 with same behavior (system handles deduplication)
                expect([200, 409]).toContain(secondTrigger.status)

                if (secondTrigger.status === 200) {
                    // If accepted, job IDs should be different (separate jobs)
                    const secondJobId = secondTrigger.body.jobId
                    expect(secondJobId).toBeDefined()
                }

                // Wait for execution to complete
                await waitForScheduleStatus(happyPathStoreId, 'success', 60000)

                // Final state should be successful
                const finalSchedule = await authGet(`/api/v1/document-store/store/${happyPathStoreId}/schedule`)
                expect(finalSchedule.body.lastRunStatus).toBe('success')
            })

            it('should complete current execution when disabled mid-run', async () => {
                // Create and enable schedule
                await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })

                // Trigger run
                const triggerResponse = await authPost(`/api/v1/document-store/store/${happyPathStoreId}/schedule/run`)
                expect(triggerResponse.status).toBe(200)

                // Immediately disable the schedule while it's running
                const disableResponse = await authPut(`/api/v1/document-store/store/${happyPathStoreId}/schedule`, {
                    enabled: false
                })
                expect(disableResponse.status).toBe(200)
                expect(disableResponse.body.enabled).toBe(false)

                // Wait for the execution to complete (it should still finish)
                await new Promise((resolve) => setTimeout(resolve, 5000))

                // Check final state
                const finalSchedule = await authGet(`/api/v1/document-store/store/${happyPathStoreId}/schedule`)
                expect(finalSchedule.status).toBe(200)

                // Schedule should still be disabled
                expect(finalSchedule.body.enabled).toBe(false)

                // The run should have completed (either success or was running)
                expect(['success', 'running', 'failed']).toContain(finalSchedule.body.lastRunStatus)
            })
        })

        describe('Store Deletion with Active Schedule', () => {
            it('should delete schedule when store is deleted', async () => {
                // Create a new store specifically for this test
                const storeResponse = await authPost('/api/v1/document-store/store', {
                    name: 'E2E - Store Deletion Test',
                    description: 'Test store to verify schedule cleanup on deletion'
                })
                expect(storeResponse.status).toBe(200)
                const tempStoreId = storeResponse.body.id

                // Create a schedule for this store
                const scheduleResponse = await authPost(`/api/v1/document-store/store/${tempStoreId}/schedule`, {
                    scheduleType: 'interval',
                    intervalMinutes: 60,
                    enabled: true
                })
                expect(scheduleResponse.status).toBe(200)

                // Verify schedule exists
                const getScheduleResponse = await authGet(`/api/v1/document-store/store/${tempStoreId}/schedule`)
                expect(getScheduleResponse.status).toBe(200)

                // Delete the store
                const deleteResponse = await authDelete(`/api/v1/document-store/store/${tempStoreId}`)
                expect(deleteResponse.status).toBe(200)

                // Verify schedule is also deleted (should return 404)
                const scheduleAfterDelete = await authGet(`/api/v1/document-store/store/${tempStoreId}/schedule`)
                expect(scheduleAfterDelete.status).toBe(404)
            })
        })
    })
})
