import { StatusCodes } from 'http-status-codes'
import * as cronParser from 'cron-parser'
import { DocumentStoreSchedule } from '../../database/entities/DocumentStoreSchedule'
import { DocumentStore } from '../../database/entities/DocumentStore'
import {
    IDocumentStoreSchedule,
    ICreateScheduleRequest,
    IUpdateScheduleRequest,
    ScheduleType,
    ScheduleStatus,
    DocumentStoreScheduleDTO
} from '../../Interface.DocumentStoreSchedule'
import { InternalFlowiseError } from '../../errors/internalFlowiseError'
import { getErrorMessage } from '../../errors/utils'
import { getRunningExpressApp } from '../../utils/getRunningExpressApp'
import logger from '../../utils/logger'

/**
 * Scheduler Service
 *
 * Provides CRUD operations and utility functions for Document Store Schedules.
 * Used by controllers and the DocumentStoreScheduler manager.
 */

// ===== Validation Functions =====

/**
 * Validate a cron expression using cron-parser.
 * Enforces standard 5-field cron format: minute hour day month dayOfWeek
 * Returns true if valid, false otherwise.
 *
 * Note: cron-parser accepts 3, 5, and 6 field formats, but we enforce
 * 5 fields for consistency and predictability.
 */
const validateCronExpression = (expression: string): boolean => {
    if (!expression || typeof expression !== 'string') {
        return false
    }

    // Enforce 5-field cron format (standard cron)
    const fields = expression.trim().split(/\s+/)
    if (fields.length !== 5) {
        return false
    }

    try {
        cronParser.parseExpression(expression)
        return true
    } catch {
        return false
    }
}

/**
 * Validate the schedule configuration from API request.
 * Throws InternalFlowiseError if invalid.
 */
const validateScheduleConfig = (config: ICreateScheduleRequest | IUpdateScheduleRequest, isCreate: boolean = false): void => {
    // For create, scheduleType is required
    if (isCreate && !config.scheduleType) {
        throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'scheduleType is required')
    }

    // Validate based on scheduleType
    if (config.scheduleType === ScheduleType.CRON) {
        if (isCreate && !config.cronExpression) {
            throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'cronExpression is required for cron schedule type')
        }
        if (config.cronExpression && !validateCronExpression(config.cronExpression)) {
            throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, `Invalid cron expression: ${config.cronExpression}`)
        }
    } else if (config.scheduleType === ScheduleType.INTERVAL) {
        if (isCreate && !config.intervalMinutes) {
            throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'intervalMinutes is required for interval schedule type')
        }
        if (config.intervalMinutes !== undefined) {
            if (config.intervalMinutes < 1) {
                throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'intervalMinutes must be at least 1')
            }
            if (config.intervalMinutes > 525600) {
                // Max 1 year
                throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'intervalMinutes cannot exceed 525600 (1 year)')
            }
        }
    }

    // Validate maxFailures if provided
    if (config.maxFailures !== undefined && config.maxFailures !== null && config.maxFailures < 1) {
        throw new InternalFlowiseError(StatusCodes.BAD_REQUEST, 'maxFailures must be at least 1 or null')
    }
}

// ===== Calculation Functions =====

/**
 * Calculate the next run time based on schedule configuration.
 */
const calculateNextRunAt = (schedule: Partial<IDocumentStoreSchedule>): Date => {
    if (schedule.scheduleType === ScheduleType.CRON && schedule.cronExpression) {
        try {
            const interval = cronParser.parseExpression(schedule.cronExpression)
            return interval.next().toDate()
        } catch (error) {
            logger.error(`📅 [scheduler]: Failed to parse cron expression: ${schedule.cronExpression}`)
            // Fallback to 1 hour from now
            return new Date(Date.now() + 60 * 60 * 1000)
        }
    } else if (schedule.scheduleType === ScheduleType.INTERVAL && schedule.intervalMinutes) {
        return new Date(Date.now() + schedule.intervalMinutes * 60 * 1000)
    }

    // Fallback: 1 hour from now
    return new Date(Date.now() + 60 * 60 * 1000)
}

// ===== CRUD Operations =====

/**
 * Create a new schedule for a document store.
 * Each store can have at most one schedule.
 */
const createSchedule = async (storeId: string, config: ICreateScheduleRequest, workspaceId: string): Promise<DocumentStoreSchedule> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)
        const storeRepo = appServer.AppDataSource.getRepository(DocumentStore)

        // Verify document store exists
        const store = await storeRepo.findOneBy({ id: storeId })
        if (!store) {
            throw new InternalFlowiseError(StatusCodes.NOT_FOUND, `Document store ${storeId} not found`)
        }

        // Check workspace authorization
        if (workspaceId && store.workspaceId !== workspaceId) {
            throw new InternalFlowiseError(StatusCodes.FORBIDDEN, 'Unauthorized access to document store')
        }

        // Check if schedule already exists
        const existing = await scheduleRepo.findOneBy({ storeId })
        if (existing) {
            throw new InternalFlowiseError(
                StatusCodes.CONFLICT,
                `Schedule already exists for document store ${storeId}. Use update instead.`
            )
        }

        // Validate config
        validateScheduleConfig(config, true)

        // Create schedule entity
        const scheduleData = DocumentStoreScheduleDTO.toEntity(config, storeId, workspaceId)
        scheduleData.enabled = config.enabled !== false // Default to true
        scheduleData.consecutiveFailures = 0

        // Calculate initial nextRunAt
        if (scheduleData.enabled) {
            scheduleData.nextRunAt = calculateNextRunAt(scheduleData as Partial<IDocumentStoreSchedule>)
        }

        const schedule = scheduleRepo.create(scheduleData)
        const savedSchedule = await scheduleRepo.save(schedule)

        logger.info(`📅 [scheduler]: Created schedule ${savedSchedule.id} for store ${storeId} (${config.scheduleType})`)

        return savedSchedule
    } catch (error) {
        if (error instanceof InternalFlowiseError) throw error
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.createSchedule - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Update an existing schedule.
 */
const updateSchedule = async (storeId: string, config: IUpdateScheduleRequest, workspaceId?: string): Promise<DocumentStoreSchedule> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        // Find existing schedule
        const schedule = await scheduleRepo.findOneBy({ storeId })
        if (!schedule) {
            throw new InternalFlowiseError(StatusCodes.NOT_FOUND, `Schedule not found for document store ${storeId}`)
        }

        // Check workspace authorization
        if (workspaceId && schedule.workspaceId !== workspaceId) {
            throw new InternalFlowiseError(StatusCodes.FORBIDDEN, 'Unauthorized access to schedule')
        }

        // Validate config
        validateScheduleConfig(config, false)

        // Apply updates
        if (config.scheduleType !== undefined) {
            schedule.scheduleType = config.scheduleType
        }
        if (config.cronExpression !== undefined) {
            schedule.cronExpression = config.cronExpression
        }
        if (config.intervalMinutes !== undefined) {
            schedule.intervalMinutes = config.intervalMinutes
        }
        if (config.enabled !== undefined) {
            schedule.enabled = config.enabled
            // Reset failure counter when re-enabling
            if (config.enabled && schedule.consecutiveFailures > 0) {
                schedule.consecutiveFailures = 0
                schedule.lastRunError = null
            }
        }
        if (config.maxFailures !== undefined) {
            schedule.maxFailures = config.maxFailures
        }

        // Recalculate nextRunAt if enabled
        if (schedule.enabled) {
            schedule.nextRunAt = calculateNextRunAt(schedule)
        } else {
            // TypeORM handles null at DB level; TS type is Date for compatibility
            schedule.nextRunAt = null as unknown as Date
        }

        const updatedSchedule = await scheduleRepo.save(schedule)

        logger.info(`📅 [scheduler]: Updated schedule ${schedule.id} for store ${storeId}`)

        return updatedSchedule
    } catch (error) {
        if (error instanceof InternalFlowiseError) throw error
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.updateSchedule - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Delete a schedule for a document store.
 */
const deleteSchedule = async (storeId: string, workspaceId?: string): Promise<void> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        const schedule = await scheduleRepo.findOneBy({ storeId })
        if (!schedule) {
            throw new InternalFlowiseError(StatusCodes.NOT_FOUND, `Schedule not found for document store ${storeId}`)
        }

        // Check workspace authorization
        if (workspaceId && schedule.workspaceId !== workspaceId) {
            throw new InternalFlowiseError(StatusCodes.FORBIDDEN, 'Unauthorized access to schedule')
        }

        await scheduleRepo.remove(schedule)

        logger.info(`📅 [scheduler]: Deleted schedule ${schedule.id} for store ${storeId}`)
    } catch (error) {
        if (error instanceof InternalFlowiseError) throw error
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.deleteSchedule - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Get schedule by document store ID.
 */
const getScheduleByStoreId = async (storeId: string, workspaceId?: string): Promise<DocumentStoreSchedule | null> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        const schedule = await scheduleRepo.findOneBy({ storeId })

        // Check workspace authorization
        if (schedule && workspaceId && schedule.workspaceId !== workspaceId) {
            throw new InternalFlowiseError(StatusCodes.FORBIDDEN, 'Unauthorized access to schedule')
        }

        return schedule
    } catch (error) {
        if (error instanceof InternalFlowiseError) throw error
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.getScheduleByStoreId - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Get schedule by ID.
 */
const getScheduleById = async (scheduleId: string): Promise<DocumentStoreSchedule | null> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        return await scheduleRepo.findOneBy({ id: scheduleId })
    } catch (error) {
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.getScheduleById - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Get all active (enabled) schedules.
 * Used by DocumentStoreScheduler during initialization.
 */
const getAllActiveSchedules = async (): Promise<DocumentStoreSchedule[]> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        return await scheduleRepo.find({ where: { enabled: true } })
    } catch (error) {
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.getAllActiveSchedules - ${getErrorMessage(error)}`
        )
    }
}

/**
 * Get all schedules for a workspace.
 */
const getAllSchedules = async (workspaceId?: string): Promise<DocumentStoreSchedule[]> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        if (workspaceId) {
            return await scheduleRepo.find({ where: { workspaceId } })
        }
        return await scheduleRepo.find()
    } catch (error) {
        throw new InternalFlowiseError(
            StatusCodes.INTERNAL_SERVER_ERROR,
            `Error: schedulerService.getAllSchedules - ${getErrorMessage(error)}`
        )
    }
}

// ===== Status Update Functions =====

/**
 * Mark schedule as running (called before upsert execution).
 */
const markScheduleRunning = async (scheduleId: string): Promise<void> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        await scheduleRepo.update(scheduleId, {
            lastRunStatus: ScheduleStatus.RUNNING,
            lastRunAt: new Date()
        })
    } catch (error) {
        logger.error(`📅 [scheduler]: Failed to mark schedule ${scheduleId} as running: ${getErrorMessage(error)}`)
    }
}

/**
 * Mark schedule as successful (called after successful upsert).
 */
const markScheduleSuccess = async (scheduleId: string): Promise<void> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        const schedule = await scheduleRepo.findOneBy({ id: scheduleId })
        if (!schedule) return

        schedule.lastRunStatus = ScheduleStatus.SUCCESS
        schedule.lastRunError = null
        schedule.consecutiveFailures = 0
        schedule.nextRunAt = calculateNextRunAt(schedule)

        await scheduleRepo.save(schedule)

        logger.info(`📅 [scheduler]: Schedule ${scheduleId} completed successfully`)
    } catch (error) {
        logger.error(`📅 [scheduler]: Failed to mark schedule ${scheduleId} as success: ${getErrorMessage(error)}`)
    }
}

/**
 * Handle schedule failure. Increments failure counter and may auto-disable.
 */
const handleScheduleFailure = async (scheduleId: string, error: Error): Promise<DocumentStoreSchedule | null> => {
    try {
        const appServer = getRunningExpressApp()
        const scheduleRepo = appServer.AppDataSource.getRepository(DocumentStoreSchedule)

        const schedule = await scheduleRepo.findOneBy({ id: scheduleId })
        if (!schedule) return null

        schedule.lastRunStatus = ScheduleStatus.FAILED
        schedule.lastRunError = error.message || 'Unknown error'
        schedule.consecutiveFailures += 1

        // Check if we should auto-disable
        if (schedule.maxFailures !== null && schedule.consecutiveFailures >= schedule.maxFailures) {
            schedule.enabled = false
            // TypeORM handles null at DB level; TS type is Date for compatibility
            schedule.nextRunAt = null as unknown as Date
            logger.warn(
                `📅 [scheduler]: Schedule ${scheduleId} auto-disabled after ${schedule.maxFailures} consecutive failures`
            )
        } else {
            // Calculate next run time
            schedule.nextRunAt = calculateNextRunAt(schedule)
        }

        const updatedSchedule = await scheduleRepo.save(schedule)

        logger.error(`📅 [scheduler]: Schedule ${scheduleId} failed: ${error.message} (failures: ${schedule.consecutiveFailures})`)

        return updatedSchedule
    } catch (err) {
        logger.error(`📅 [scheduler]: Failed to handle schedule failure for ${scheduleId}: ${getErrorMessage(err)}`)
        return null
    }
}

export default {
    // Validation
    validateCronExpression,
    validateScheduleConfig,

    // Calculation
    calculateNextRunAt,

    // CRUD
    createSchedule,
    updateSchedule,
    deleteSchedule,
    getScheduleByStoreId,
    getScheduleById,
    getAllActiveSchedules,
    getAllSchedules,

    // Status updates
    markScheduleRunning,
    markScheduleSuccess,
    handleScheduleFailure
}
