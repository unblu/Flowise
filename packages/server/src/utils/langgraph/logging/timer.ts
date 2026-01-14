/**
 * LangGraph Performance Timer
 *
 * High-resolution timer for measuring node execution duration
 */

/**
 * Timer instance for measuring duration
 */
export class Timer {
    private startTime: number
    private endTime: number | null = null
    public readonly label: string

    constructor(label: string) {
        this.label = label
        this.startTime = performance.now()
    }

    /**
     * Stop the timer and return duration in milliseconds
     */
    stop(): number {
        if (this.endTime === null) {
            this.endTime = performance.now()
        }
        return this.durationMs
    }

    /**
     * Get duration in milliseconds (can be called multiple times)
     */
    get durationMs(): number {
        const end = this.endTime ?? performance.now()
        return Math.round(end - this.startTime)
    }

    /**
     * Check if timer has been stopped
     */
    get isStopped(): boolean {
        return this.endTime !== null
    }
}

/**
 * Timer factory with tracking capabilities
 */
class TimerFactory {
    private activeTimers: Map<string, Timer> = new Map()
    private completedTimings: Array<{ label: string; durationMs: number }> = []

    /**
     * Start a new timer
     */
    start(label: string): Timer {
        const timer = new Timer(label)
        this.activeTimers.set(label, timer)
        return timer
    }

    /**
     * Stop a timer by label and record the timing
     */
    stop(label: string): number {
        const timer = this.activeTimers.get(label)
        if (!timer) {
            return 0
        }

        const duration = timer.stop()
        this.activeTimers.delete(label)
        this.completedTimings.push({ label, durationMs: duration })
        return duration
    }

    /**
     * Get all completed timings
     */
    getTimings(): Array<{ label: string; durationMs: number }> {
        return [...this.completedTimings]
    }

    /**
     * Get timing summary
     */
    getSummary(): {
        total: number
        count: number
        average: number
        slowest: { label: string; durationMs: number } | null
        fastest: { label: string; durationMs: number } | null
    } {
        if (this.completedTimings.length === 0) {
            return { total: 0, count: 0, average: 0, slowest: null, fastest: null }
        }

        const total = this.completedTimings.reduce((sum, t) => sum + t.durationMs, 0)
        const sorted = [...this.completedTimings].sort((a, b) => b.durationMs - a.durationMs)

        return {
            total,
            count: this.completedTimings.length,
            average: Math.round(total / this.completedTimings.length),
            slowest: sorted[0],
            fastest: sorted[sorted.length - 1]
        }
    }

    /**
     * Clear all timings (for new execution)
     */
    clear(): void {
        this.activeTimers.clear()
        this.completedTimings = []
    }
}

/**
 * Global timer factory instance
 */
export const lgTimer = new TimerFactory()

/**
 * Create a standalone timer (not tracked globally)
 */
export function createTimer(label: string): Timer {
    return new Timer(label)
}
