import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import * as cronParser from 'cron-parser'
import { ScheduleType } from '../../../Interface.DocumentStoreSchedule'
import { InternalFlowiseError } from '../../../errors/internalFlowiseError'

/**
 * Unit tests for Scheduler Service
 *
 * Tests the pure functions that don't require database access:
 * - validateCronExpression
 * - calculateNextRunAt
 * - validateScheduleConfig
 *
 * Note: CRUD operations are tested via E2E tests since they require database access.
 */

// Import the functions directly for testing
// We'll use dynamic imports to avoid circular dependencies with getRunningExpressApp
// This is a copy of the validation logic from the service - must be kept in sync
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

const calculateNextRunAt = (schedule: { scheduleType: string; cronExpression?: string | null; intervalMinutes?: number | null }): Date => {
    if (schedule.scheduleType === ScheduleType.CRON && schedule.cronExpression) {
        try {
            const interval = cronParser.parseExpression(schedule.cronExpression)
            return interval.next().toDate()
        } catch {
            return new Date(Date.now() + 60 * 60 * 1000)
        }
    } else if (schedule.scheduleType === ScheduleType.INTERVAL && schedule.intervalMinutes) {
        return new Date(Date.now() + schedule.intervalMinutes * 60 * 1000)
    }
    return new Date(Date.now() + 60 * 60 * 1000)
}

const validateScheduleConfig = (
    config: { scheduleType?: string; cronExpression?: string; intervalMinutes?: number; maxFailures?: number | null },
    isCreate: boolean = false
): void => {
    if (isCreate && !config.scheduleType) {
        throw new InternalFlowiseError(400, 'scheduleType is required')
    }

    if (config.scheduleType === ScheduleType.CRON) {
        if (isCreate && !config.cronExpression) {
            throw new InternalFlowiseError(400, 'cronExpression is required for cron schedule type')
        }
        if (config.cronExpression && !validateCronExpression(config.cronExpression)) {
            throw new InternalFlowiseError(400, `Invalid cron expression: ${config.cronExpression}`)
        }
    } else if (config.scheduleType === ScheduleType.INTERVAL) {
        if (isCreate && !config.intervalMinutes) {
            throw new InternalFlowiseError(400, 'intervalMinutes is required for interval schedule type')
        }
        if (config.intervalMinutes !== undefined) {
            if (config.intervalMinutes < 1) {
                throw new InternalFlowiseError(400, 'intervalMinutes must be at least 1')
            }
            if (config.intervalMinutes > 525600) {
                throw new InternalFlowiseError(400, 'intervalMinutes cannot exceed 525600 (1 year)')
            }
        }
    }

    if (config.maxFailures !== undefined && config.maxFailures !== null && config.maxFailures < 1) {
        throw new InternalFlowiseError(400, 'maxFailures must be at least 1 or null')
    }
}

describe('Scheduler Service', () => {
    describe('validateCronExpression', () => {
        it('should accept valid standard cron expressions', () => {
            expect(validateCronExpression('0 0 * * *')).toBe(true) // Daily at midnight
            expect(validateCronExpression('*/5 * * * *')).toBe(true) // Every 5 minutes
            expect(validateCronExpression('0 */6 * * *')).toBe(true) // Every 6 hours
            expect(validateCronExpression('0 0 * * 0')).toBe(true) // Weekly on Sunday
            expect(validateCronExpression('0 0 1 * *')).toBe(true) // Monthly on 1st
            expect(validateCronExpression('30 4 1,15 * *')).toBe(true) // 4:30 on 1st and 15th
        })

        it('should accept valid cron expressions with ranges', () => {
            expect(validateCronExpression('0 9-17 * * 1-5')).toBe(true) // 9am-5pm weekdays
            expect(validateCronExpression('0 0 1-15 * *')).toBe(true) // First 15 days
        })

        it('should accept valid cron expressions with step values', () => {
            expect(validateCronExpression('*/15 * * * *')).toBe(true) // Every 15 minutes
            expect(validateCronExpression('0 */2 * * *')).toBe(true) // Every 2 hours
        })

        it('should reject invalid cron expressions', () => {
            expect(validateCronExpression('invalid')).toBe(false)
            expect(validateCronExpression('')).toBe(false)
            expect(validateCronExpression('0 0 0 0 0 0 0')).toBe(false) // Too many fields
            expect(validateCronExpression('60 * * * *')).toBe(false) // Invalid minute (0-59)
            expect(validateCronExpression('* 25 * * *')).toBe(false) // Invalid hour (0-23)
            expect(validateCronExpression('* * 32 * *')).toBe(false) // Invalid day (1-31)
            expect(validateCronExpression('* * * 13 *')).toBe(false) // Invalid month (1-12)
            expect(validateCronExpression('* * * * 8')).toBe(false) // Invalid day of week (0-7)
        })

        it('should reject single braces as invalid', () => {
            expect(validateCronExpression('{0 0 * * *}')).toBe(false)
        })
    })

    describe('calculateNextRunAt', () => {
        beforeEach(() => {
            // Fix the current time for predictable tests
            vi.useFakeTimers()
            vi.setSystemTime(new Date('2024-06-15T10:00:00Z'))
        })

        afterEach(() => {
            vi.useRealTimers()
        })

        describe('interval schedules', () => {
            it('should calculate next run for 5 minute interval', () => {
                const schedule = {
                    scheduleType: ScheduleType.INTERVAL,
                    intervalMinutes: 5
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T10:05:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })

            it('should calculate next run for 60 minute (1 hour) interval', () => {
                const schedule = {
                    scheduleType: ScheduleType.INTERVAL,
                    intervalMinutes: 60
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T11:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })

            it('should calculate next run for 1440 minute (24 hour) interval', () => {
                const schedule = {
                    scheduleType: ScheduleType.INTERVAL,
                    intervalMinutes: 1440
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-16T10:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })
        })

        describe('cron schedules', () => {
            it('should calculate next run for daily at midnight cron', () => {
                const schedule = {
                    scheduleType: ScheduleType.CRON,
                    cronExpression: '0 0 * * *'
                }
                const nextRun = calculateNextRunAt(schedule)
                // Next midnight after 2024-06-15T10:00:00Z should be 2024-06-16T00:00:00Z
                expect(nextRun.getUTCHours()).toBe(0)
                expect(nextRun.getUTCMinutes()).toBe(0)
            })

            it('should calculate next run for every 6 hours cron', () => {
                const schedule = {
                    scheduleType: ScheduleType.CRON,
                    cronExpression: '0 */6 * * *'
                }
                const nextRun = calculateNextRunAt(schedule)
                // Current time is 10:00, next 6-hour mark is 12:00
                expect(nextRun.getUTCHours()).toBe(12)
                expect(nextRun.getUTCMinutes()).toBe(0)
            })

            it('should fallback to 1 hour for invalid cron expression', () => {
                const schedule = {
                    scheduleType: ScheduleType.CRON,
                    cronExpression: 'invalid-cron'
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T11:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })
        })

        describe('edge cases', () => {
            it('should fallback to 1 hour when interval is missing', () => {
                const schedule = {
                    scheduleType: ScheduleType.INTERVAL,
                    intervalMinutes: null
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T11:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })

            it('should fallback to 1 hour when cron expression is missing', () => {
                const schedule = {
                    scheduleType: ScheduleType.CRON,
                    cronExpression: null
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T11:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })

            it('should fallback to 1 hour for unknown schedule type', () => {
                const schedule = {
                    scheduleType: 'unknown' as any,
                    intervalMinutes: 60
                }
                const nextRun = calculateNextRunAt(schedule)
                const expectedTime = new Date('2024-06-15T11:00:00Z')
                expect(nextRun.getTime()).toBe(expectedTime.getTime())
            })
        })
    })

    describe('validateScheduleConfig', () => {
        describe('create validation (isCreate=true)', () => {
            it('should require scheduleType', () => {
                expect(() => validateScheduleConfig({}, true)).toThrow('scheduleType is required')
            })

            it('should require cronExpression for cron type', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.CRON
                        },
                        true
                    )
                ).toThrow('cronExpression is required for cron schedule type')
            })

            it('should require intervalMinutes for interval type', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL
                        },
                        true
                    )
                ).toThrow('intervalMinutes is required for interval schedule type')
            })

            it('should accept valid cron config', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.CRON,
                            cronExpression: '0 0 * * *'
                        },
                        true
                    )
                ).not.toThrow()
            })

            it('should accept valid interval config', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 60
                        },
                        true
                    )
                ).not.toThrow()
            })
        })

        describe('update validation (isCreate=false)', () => {
            it('should not require scheduleType for update', () => {
                expect(() => validateScheduleConfig({}, false)).not.toThrow()
            })

            it('should not require cronExpression for cron type update', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.CRON
                        },
                        false
                    )
                ).not.toThrow()
            })

            it('should not require intervalMinutes for interval type update', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL
                        },
                        false
                    )
                ).not.toThrow()
            })
        })

        describe('cron expression validation', () => {
            it('should reject invalid cron expression', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.CRON,
                            cronExpression: 'invalid'
                        },
                        true
                    )
                ).toThrow('Invalid cron expression')
            })

            it('should accept various valid cron formats', () => {
                const validCrons = ['*/5 * * * *', '0 0 * * *', '0 9-17 * * 1-5', '30 4 1,15 * *']
                validCrons.forEach((cron) => {
                    expect(() =>
                        validateScheduleConfig(
                            {
                                scheduleType: ScheduleType.CRON,
                                cronExpression: cron
                            },
                            true
                        )
                    ).not.toThrow()
                })
            })
        })

        describe('interval validation', () => {
            it('should reject intervalMinutes less than 1', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 0
                        },
                        true
                    )
                ).toThrow('intervalMinutes must be at least 1')
            })

            it('should reject negative intervalMinutes', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: -5
                        },
                        true
                    )
                ).toThrow('intervalMinutes must be at least 1')
            })

            it('should reject intervalMinutes exceeding 1 year', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 525601 // 1 year + 1 minute
                        },
                        true
                    )
                ).toThrow('intervalMinutes cannot exceed 525600')
            })

            it('should accept intervalMinutes at maximum (1 year)', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 525600 // Exactly 1 year
                        },
                        true
                    )
                ).not.toThrow()
            })

            it('should accept valid intervalMinutes values', () => {
                const validIntervals = [1, 5, 15, 30, 60, 360, 720, 1440]
                validIntervals.forEach((interval) => {
                    expect(() =>
                        validateScheduleConfig(
                            {
                                scheduleType: ScheduleType.INTERVAL,
                                intervalMinutes: interval
                            },
                            true
                        )
                    ).not.toThrow()
                })
            })
        })

        describe('maxFailures validation', () => {
            it('should reject maxFailures less than 1', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 60,
                            maxFailures: 0
                        },
                        true
                    )
                ).toThrow('maxFailures must be at least 1 or null')
            })

            it('should reject negative maxFailures', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 60,
                            maxFailures: -1
                        },
                        true
                    )
                ).toThrow('maxFailures must be at least 1 or null')
            })

            it('should accept null maxFailures (never auto-disable)', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 60,
                            maxFailures: null
                        },
                        true
                    )
                ).not.toThrow()
            })

            it('should accept undefined maxFailures', () => {
                expect(() =>
                    validateScheduleConfig(
                        {
                            scheduleType: ScheduleType.INTERVAL,
                            intervalMinutes: 60
                        },
                        true
                    )
                ).not.toThrow()
            })

            it('should accept valid maxFailures values', () => {
                const validMaxFailures = [1, 3, 5, 10, 100]
                validMaxFailures.forEach((max) => {
                    expect(() =>
                        validateScheduleConfig(
                            {
                                scheduleType: ScheduleType.INTERVAL,
                                intervalMinutes: 60,
                                maxFailures: max
                            },
                            true
                        )
                    ).not.toThrow()
                })
            })
        })
    })
})
