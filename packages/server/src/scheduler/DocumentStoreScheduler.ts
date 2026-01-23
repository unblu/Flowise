import { Queue, Worker, RedisOptions } from 'bullmq'
import { DataSource } from 'typeorm'
import { DocumentStoreSchedule } from '../database/entities/DocumentStoreSchedule'
import { IScheduledUpsertJobData, ScheduleType } from '../Interface.DocumentStoreSchedule'
import schedulerService from '../services/scheduler'
import documentStoreService from '../services/documentstore'
import logger from '../utils/logger'
import { getErrorMessage } from '../errors/utils'
import { UsageCacheManager } from '../UsageCacheManager'
import { getRunningExpressApp } from '../utils/getRunningExpressApp'

const SCHEDULER_QUEUE_NAME = 'docstore-scheduler'
const SCHEDULER_JOB_PREFIX = 'docstore-schedule'

/**
 * DocumentStoreScheduler
 *
 * Manages scheduled document store upserts using BullMQ Job Schedulers.
 * This is a singleton that registers and manages repeatable jobs for
 * automatic document store refreshes.
 *
 * Key features:
 * - Creates its OWN Redis connection (independent of MODE=queue)
 * - Uses BullMQ's `upsertJobScheduler` for idempotent schedule registration
 * - Multi-instance safe (BullMQ handles coordination via Redis)
 * - Supports both cron expressions and interval-based schedules
 * - Runs its own Worker to process scheduled jobs
 *
 * Requirements:
 * - REDIS_URL environment variable must be set
 * - Works with or without MODE=queue
 */
export class DocumentStoreScheduler {
    private static instance: DocumentStoreScheduler
    private queue: Queue | null = null
    private worker: Worker | null = null
    private connection: RedisOptions | null = null
    private initialized: boolean = false
    private appDataSource: DataSource | null = null
    private usageCacheManager: UsageCacheManager | null = null

    private constructor() {}

    public static getInstance(): DocumentStoreScheduler {
        if (!DocumentStoreScheduler.instance) {
            DocumentStoreScheduler.instance = new DocumentStoreScheduler()
        }
        return DocumentStoreScheduler.instance
    }

    /**
     * Check if the scheduler is ready to use.
     * Returns false if Redis is not configured.
     */
    public isReady(): boolean {
        return this.initialized && this.queue !== null
    }

    /**
     * Parse REDIS_URL into RedisOptions for BullMQ.
     */
    private parseRedisUrl(redisUrl: string): RedisOptions {
        const url = new URL(redisUrl)
        return {
            host: url.hostname,
            port: parseInt(url.port) || 6379,
            password: url.password || undefined,
            username: url.username || undefined,
            db: url.pathname ? parseInt(url.pathname.slice(1)) || 0 : 0
        }
    }

    /**
     * Initialize the scheduler with its own Redis connection.
     * Should only be called once during server startup.
     *
     * @param appDataSource - TypeORM DataSource for database access
     * @param usageCacheManager - Usage cache manager for tracking
     */
    public async initialize(appDataSource: DataSource, usageCacheManager: UsageCacheManager): Promise<void> {
        if (this.initialized) {
            logger.warn('📅 [scheduler]: DocumentStoreScheduler already initialized')
            return
        }

        // Check for Redis URL
        const redisUrl = process.env.REDIS_URL
        if (!redisUrl) {
            logger.info('📅 [scheduler]: REDIS_URL not configured - scheduled upserts disabled')
            return
        }

        this.appDataSource = appDataSource
        this.usageCacheManager = usageCacheManager

        try {
            // Parse Redis URL and create connection
            this.connection = this.parseRedisUrl(redisUrl)

            // Create our own queue for scheduled jobs
            this.queue = new Queue(SCHEDULER_QUEUE_NAME, {
                connection: this.connection,
                defaultJobOptions: {
                    removeOnComplete: true,
                    removeOnFail: 100
                }
            })

            // Create worker to process scheduled jobs
            this.worker = new Worker(
                SCHEDULER_QUEUE_NAME,
                async (job) => {
                    return await this.processScheduledUpsert(job.data as IScheduledUpsertJobData)
                },
                {
                    connection: this.connection,
                    concurrency: 1 // Process one scheduled job at a time
                }
            )

            // Handle worker events
            this.worker.on('completed', (job) => {
                logger.debug(`📅 [scheduler]: Job ${job.id} completed`)
            })

            this.worker.on('failed', (job, error) => {
                logger.error(`📅 [scheduler]: Job ${job?.id} failed: ${getErrorMessage(error)}`)
            })

            this.initialized = true
            logger.info('📅 [scheduler]: Initializing Document Store Scheduler...')

            // Load all active schedules from database and register with BullMQ
            const activeSchedules = await schedulerService.getAllActiveSchedules()
            logger.info(`📅 [scheduler]: Found ${activeSchedules.length} active schedule(s)`)

            for (const schedule of activeSchedules) {
                try {
                    await this.registerSchedule(schedule)
                } catch (error) {
                    logger.error(`📅 [scheduler]: Failed to register schedule ${schedule.id}: ${getErrorMessage(error)}`)
                }
            }

            logger.info('📅 [scheduler]: Document Store Scheduler initialized successfully')
        } catch (error) {
            logger.error(`📅 [scheduler]: Failed to initialize scheduler: ${getErrorMessage(error)}`)
            // Don't throw - scheduler is optional, server should continue
        }
    }

    /**
     * Process a scheduled document store upsert.
     * This is called by the Worker when a scheduled job triggers.
     */
    private async processScheduledUpsert(data: IScheduledUpsertJobData): Promise<any> {
        const { scheduleId, storeId, workspaceId } = data

        logger.info(`📅 [scheduler]: Starting scheduled upsert for store ${storeId} (schedule: ${scheduleId})`)

        // Get the schedule to verify it's still enabled
        const schedule = await schedulerService.getScheduleById(scheduleId)
        if (!schedule) {
            logger.warn(`📅 [scheduler]: Schedule ${scheduleId} not found, skipping upsert`)
            return { success: false, reason: 'Schedule not found' }
        }

        if (!schedule.enabled) {
            logger.warn(`📅 [scheduler]: Schedule ${scheduleId} is disabled, skipping upsert`)
            return { success: false, reason: 'Schedule disabled' }
        }

        // Mark as running
        await schedulerService.markScheduleRunning(scheduleId)

        const startTime = Date.now()

        try {
            // Check if the store has any loaders before attempting upsert
            // A scheduled upsert for a store with no loaders is a configuration error
            const appServer = getRunningExpressApp()
            const { DocumentStore } = await import('../database/entities/DocumentStore')
            const store = await appServer.AppDataSource.getRepository(DocumentStore).findOneBy({ id: storeId })

            if (!store) {
                throw new Error(`Document store ${storeId} not found`)
            }

            const loaders = store.loaders ? JSON.parse(store.loaders) : []
            if (!loaders || loaders.length === 0) {
                throw new Error('Document store has no loaders configured. Add document loaders before scheduling upserts.')
            }

            // Execute the refresh using the existing middleware
            // Note: For scheduled upserts, we refresh ALL loaders in the store (empty items array)
            await documentStoreService.refreshDocStoreMiddleware(
                storeId,
                { items: [] }, // Empty items = refresh all loaders
                workspaceId, // orgId (using workspaceId as fallback)
                workspaceId,
                workspaceId, // subscriptionId (using workspaceId as fallback)
                this.usageCacheManager!
            )

            const duration = Date.now() - startTime
            logger.info(`📅 [scheduler]: Completed scheduled upsert for store ${storeId} in ${duration}ms`)

            // Mark as success
            await schedulerService.markScheduleSuccess(scheduleId)

            return { success: true, duration }
        } catch (error) {
            const duration = Date.now() - startTime
            logger.error(
                `📅 [scheduler]: Failed scheduled upsert for store ${storeId} after ${duration}ms: ${getErrorMessage(error)}`
            )

            // Handle failure (may auto-disable schedule)
            await schedulerService.handleScheduleFailure(scheduleId, error as Error)

            return { success: false, error: getErrorMessage(error), duration }
        }
    }

    /**
     * Generate a unique job scheduler ID for a schedule.
     */
    private getSchedulerKey(scheduleId: string): string {
        return `${SCHEDULER_JOB_PREFIX}-${scheduleId}`
    }

    /**
     * Register a schedule with BullMQ Job Scheduler.
     * Uses `upsertJobScheduler` which is idempotent - safe to call multiple times.
     */
    public async registerSchedule(schedule: DocumentStoreSchedule): Promise<void> {
        if (!this.queue) {
            logger.warn('📅 [scheduler]: Queue not available, skipping schedule registration')
            return
        }

        if (!schedule.enabled) {
            logger.debug(`📅 [scheduler]: Schedule ${schedule.id} is disabled, skipping registration`)
            return
        }

        const schedulerKey = this.getSchedulerKey(schedule.id)

        // Build repeat options based on schedule type
        const repeatOptions =
            schedule.scheduleType === ScheduleType.CRON
                ? { pattern: schedule.cronExpression! }
                : { every: schedule.intervalMinutes! * 60 * 1000 } // Convert minutes to milliseconds

        // Job data that will be passed to the worker
        const jobData: IScheduledUpsertJobData = {
            scheduleId: schedule.id,
            storeId: schedule.storeId,
            isScheduledUpsert: true,
            workspaceId: schedule.workspaceId
        }

        try {
            // upsertJobScheduler is idempotent - it creates or updates the scheduler
            await this.queue.upsertJobScheduler(
                schedulerKey,
                repeatOptions,
                {
                    name: 'scheduled-docstore-upsert',
                    data: jobData,
                    opts: {
                        removeOnComplete: true,
                        removeOnFail: 100 // Keep last 100 failed jobs for debugging
                    }
                }
            )

            logger.info(
                `📅 [scheduler]: Registered schedule ${schedule.id} for store ${schedule.storeId} ` +
                    `(${schedule.scheduleType}: ${schedule.cronExpression || schedule.intervalMinutes + ' min'})`
            )
        } catch (error) {
            logger.error(`📅 [scheduler]: Failed to register schedule ${schedule.id}: ${getErrorMessage(error)}`)
            throw error
        }
    }

    /**
     * Unregister a schedule from BullMQ.
     */
    public async unregisterSchedule(scheduleId: string): Promise<void> {
        if (!this.queue) {
            logger.warn('📅 [scheduler]: Queue not available, skipping schedule unregistration')
            return
        }

        const schedulerKey = this.getSchedulerKey(scheduleId)

        try {
            await this.queue.removeJobScheduler(schedulerKey)
            logger.info(`📅 [scheduler]: Unregistered schedule ${scheduleId}`)
        } catch (error) {
            // It's OK if the scheduler doesn't exist (maybe never registered)
            logger.debug(`📅 [scheduler]: Could not unregister schedule ${scheduleId}: ${getErrorMessage(error)}`)
        }
    }

    /**
     * Update a schedule in BullMQ.
     * If enabled, registers/updates the scheduler.
     * If disabled, unregisters the scheduler.
     */
    public async updateSchedule(schedule: DocumentStoreSchedule): Promise<void> {
        if (schedule.enabled) {
            // upsertJobScheduler handles both create and update
            await this.registerSchedule(schedule)
        } else {
            await this.unregisterSchedule(schedule.id)
        }
    }

    /**
     * Manually trigger a schedule immediately.
     * Creates a one-time job that runs now, independent of the scheduled timing.
     *
     * @returns The job ID of the created job
     */
    public async triggerScheduleNow(schedule: DocumentStoreSchedule): Promise<string> {
        if (!this.queue) {
            throw new Error('Queue not available - scheduled upserts require REDIS_URL to be configured')
        }

        const jobData: IScheduledUpsertJobData = {
            scheduleId: schedule.id,
            storeId: schedule.storeId,
            isScheduledUpsert: true,
            workspaceId: schedule.workspaceId
        }

        const job = await this.queue.add('manual-docstore-upsert', jobData, {
            removeOnComplete: true,
            removeOnFail: 100
        })

        logger.info(`📅 [scheduler]: Manually triggered schedule ${schedule.id}, job ID: ${job.id}`)

        return job.id ?? 'unknown'
    }

    /**
     * Get the status of all registered schedulers.
     * Useful for debugging and monitoring.
     */
    public async getSchedulerStatus(): Promise<{ schedulerId: string; next: Date | null }[]> {
        if (!this.queue) {
            return []
        }

        try {
            const schedulers = await this.queue.getJobSchedulers()
            return schedulers.map((s) => ({
                schedulerId: s.key,
                next: s.next ? new Date(s.next) : null
            }))
        } catch (error) {
            logger.error(`📅 [scheduler]: Failed to get scheduler status: ${getErrorMessage(error)}`)
            return []
        }
    }

    /**
     * Shutdown the scheduler gracefully.
     * Called during server shutdown.
     */
    public async shutdown(): Promise<void> {
        logger.info('📅 [scheduler]: Shutting down Document Store Scheduler...')

        // Close worker first
        if (this.worker) {
            await this.worker.close()
            this.worker = null
        }

        // Close queue
        if (this.queue) {
            await this.queue.close()
            this.queue = null
        }

        this.initialized = false
        this.connection = null
        this.appDataSource = null
        this.usageCacheManager = null

        logger.info('📅 [scheduler]: Document Store Scheduler shut down')
    }
}
