import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { IDocumentStoreSchedule, ScheduleStatus, ScheduleType } from '../../Interface.DocumentStoreSchedule'

/**
 * DocumentStoreSchedule Entity
 *
 * Stores configuration for scheduled document store upserts.
 * Each document store can have one schedule that automatically
 * triggers upserts at configured intervals or cron expressions.
 *
 * The schedule is executed via BullMQ Job Schedulers, which provides:
 * - Persistent scheduling (survives server restarts)
 * - Multi-instance safety (only one worker executes each job)
 * - Automatic retry on failure
 */
@Entity()
export class DocumentStoreSchedule implements IDocumentStoreSchedule {
    @PrimaryGeneratedColumn('uuid')
    id: string

    /**
     * Foreign key to the DocumentStore this schedule belongs to.
     * Each store can have at most one schedule.
     */
    @Column({ type: 'uuid' })
    @Index('IDX_docstore_schedule_storeId')
    storeId: string

    /**
     * Whether the schedule is currently active.
     * Disabled schedules won't trigger new upserts.
     */
    @Column({ default: false })
    enabled: boolean

    /**
     * Type of schedule: 'cron' for cron expressions, 'interval' for simple intervals.
     */
    @Column({ type: 'text' })
    scheduleType: ScheduleType

    /**
     * Cron expression for cron-type schedules.
     * Examples: "0 0 * * *" (daily at midnight), "0 0,6,12,18 * * *" (every 6 hours)
     */
    @Column({ type: 'text', nullable: true })
    cronExpression: string | null

    /**
     * Interval in minutes for interval-type schedules.
     * Examples: 60 (hourly), 1440 (daily)
     */
    @Column({ type: 'integer', nullable: true })
    intervalMinutes: number | null

    /**
     * Timestamp of the last upsert execution.
     * Note: Using Date (not Date|null) for TypeORM to infer correct DB-specific type
     */
    @Column({ nullable: true })
    lastRunAt: Date

    /**
     * Calculated next run time based on schedule configuration.
     * Updated after each run or when schedule is modified.
     * Note: Using Date (not Date|null) for TypeORM to infer correct DB-specific type
     */
    @Column({ nullable: true })
    nextRunAt: Date

    /**
     * Status of the last execution: 'success', 'failed', or 'running'.
     */
    @Column({ type: 'text', nullable: true })
    lastRunStatus: ScheduleStatus | null

    /**
     * Error message from the last failed execution.
     */
    @Column({ type: 'text', nullable: true })
    lastRunError: string | null

    /**
     * Counter for consecutive failures.
     * Reset to 0 on success. Used for auto-disable feature.
     */
    @Column({ type: 'integer', default: 0 })
    consecutiveFailures: number

    /**
     * Maximum allowed consecutive failures before auto-disabling.
     * Set to null to never auto-disable.
     */
    @Column({ type: 'integer', nullable: true })
    maxFailures: number | null

    /**
     * Workspace ID for multi-tenancy.
     * All schedules are scoped to a workspace.
     */
    @Column({ type: 'text', nullable: true })
    @Index('IDX_docstore_schedule_workspaceId')
    workspaceId: string

    @CreateDateColumn()
    createdDate: Date

    @UpdateDateColumn()
    updatedDate: Date
}
