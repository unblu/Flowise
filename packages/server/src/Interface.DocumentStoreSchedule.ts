/**
 * Document Store Schedule Interfaces
 *
 * These interfaces define the types for scheduled document store upserts.
 * The schedule system uses BullMQ Job Schedulers for reliable, distributed
 * execution of periodic document store refreshes.
 */

/**
 * Schedule type determines how the schedule timing is configured
 */
export enum ScheduleType {
    /** Cron expression for complex scheduling (e.g., "0 0 * * *" for daily at midnight) */
    CRON = 'cron',
    /** Simple interval in minutes (e.g., 60 for hourly) */
    INTERVAL = 'interval'
}

/**
 * Status of the last schedule execution
 */
export enum ScheduleStatus {
    /** Schedule executed successfully */
    SUCCESS = 'success',
    /** Schedule execution failed */
    FAILED = 'failed',
    /** Schedule is currently running */
    RUNNING = 'running'
}

/**
 * Core interface for a Document Store Schedule entity
 */
export interface IDocumentStoreSchedule {
    id: string
    storeId: string
    enabled: boolean
    scheduleType: ScheduleType
    cronExpression: string | null
    intervalMinutes: number | null
    /**
     * Note: TypeScript type is Date (not Date | null) for TypeORM compatibility.
     * TypeORM infers 'Object' type for union types like Date | null.
     * The nullable: true column option handles null values at the database level.
     */
    lastRunAt: Date
    nextRunAt: Date
    lastRunStatus: ScheduleStatus | null
    lastRunError: string | null
    consecutiveFailures: number
    maxFailures: number | null
    workspaceId: string
    createdDate: Date
    updatedDate: Date
}

/**
 * Request body for creating a new schedule
 */
export interface ICreateScheduleRequest {
    /** Type of schedule: 'cron' or 'interval' */
    scheduleType: ScheduleType
    /** Cron expression (required if scheduleType === 'cron') */
    cronExpression?: string
    /** Interval in minutes (required if scheduleType === 'interval') */
    intervalMinutes?: number
    /** Whether the schedule is active (default: true) */
    enabled?: boolean
    /** Auto-disable after X consecutive failures (null = never auto-disable) */
    maxFailures?: number | null
}

/**
 * Request body for updating an existing schedule
 */
export interface IUpdateScheduleRequest {
    scheduleType?: ScheduleType
    cronExpression?: string
    intervalMinutes?: number
    enabled?: boolean
    maxFailures?: number | null
}

/**
 * Response when a schedule is returned from the API
 */
export interface IScheduleResponse extends IDocumentStoreSchedule {}

/**
 * Response when manually triggering a schedule
 */
export interface ITriggerScheduleResponse {
    /** The ID of the created job */
    jobId: string
    /** Human-readable message */
    message: string
}

/**
 * Data passed to BullMQ job for scheduled upserts
 */
export interface IScheduledUpsertJobData {
    /** The schedule ID that triggered this job */
    scheduleId: string
    /** The document store ID to upsert */
    storeId: string
    /** Flag to identify this as a scheduled upsert */
    isScheduledUpsert: true
    /** Workspace ID for multi-tenancy */
    workspaceId: string
}

/**
 * Data Transfer Object for DocumentStoreSchedule
 * Handles conversion between entity and API request/response
 */
export class DocumentStoreScheduleDTO {
    id: string
    storeId: string
    enabled: boolean
    scheduleType: ScheduleType
    cronExpression: string | null
    intervalMinutes: number | null
    lastRunAt: Date
    nextRunAt: Date
    lastRunStatus: ScheduleStatus | null
    lastRunError: string | null
    consecutiveFailures: number
    maxFailures: number | null
    workspaceId: string
    createdDate: Date
    updatedDate: Date

    constructor() {}

    /**
     * Convert a database entity to a DTO for API response
     */
    static fromEntity(entity: IDocumentStoreSchedule): DocumentStoreScheduleDTO {
        const dto = new DocumentStoreScheduleDTO()
        Object.assign(dto, entity)

        // Ensure enum types are properly set
        dto.scheduleType = entity.scheduleType as ScheduleType
        dto.lastRunStatus = entity.lastRunStatus as ScheduleStatus | null

        return dto
    }

    /**
     * Convert multiple entities to DTOs
     */
    static fromEntities(entities: IDocumentStoreSchedule[]): DocumentStoreScheduleDTO[] {
        if (!entities || entities.length === 0) {
            return []
        }
        return entities.map((entity) => this.fromEntity(entity))
    }

    /**
     * Convert an API request to a partial entity for creation/update
     */
    static toEntity(body: ICreateScheduleRequest | IUpdateScheduleRequest, storeId?: string, workspaceId?: string): Partial<IDocumentStoreSchedule> {
        const entity: Partial<IDocumentStoreSchedule> = {}

        if (storeId) {
            entity.storeId = storeId
        }

        if (workspaceId) {
            entity.workspaceId = workspaceId
        }

        if (body.scheduleType !== undefined) {
            entity.scheduleType = body.scheduleType
        }

        if (body.cronExpression !== undefined) {
            entity.cronExpression = body.cronExpression
        }

        if (body.intervalMinutes !== undefined) {
            entity.intervalMinutes = body.intervalMinutes
        }

        if (body.enabled !== undefined) {
            entity.enabled = body.enabled
        } else if (storeId) {
            // Default to enabled for new schedules
            entity.enabled = true
        }

        if (body.maxFailures !== undefined) {
            entity.maxFailures = body.maxFailures
        }

        return entity
    }
}
