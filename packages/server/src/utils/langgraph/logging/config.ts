/**
 * LangGraph Logging Configuration
 *
 * Handles ENV parsing and category enablement
 */

import { LogCategory } from './types'

/**
 * All available log categories
 */
export const ALL_CATEGORIES: LogCategory[] = ['graph', 'state', 'exec', 'routing', 'vars', 'interrupt', 'perf']

/**
 * Default limits for truncation
 */
export const DEFAULT_MAX_STATE_LENGTH = 10000
export const DEFAULT_MAX_MESSAGES = 50
export const DEFAULT_MAX_PREVIEW_LENGTH = 200

/**
 * Performance thresholds (in ms)
 */
export const PERF_THRESHOLDS = {
    fast: 100, // < 100ms
    normal: 1000, // < 1s
    slow: 5000, // < 5s
    very_slow: Infinity // >= 5s
} as const

/**
 * Parsed configuration from environment
 */
interface LogConfig {
    enabled: boolean
    categories: Set<LogCategory>
    maxStateLength: number
    maxMessages: number
    maxPreviewLength: number
}

let cachedConfig: LogConfig | null = null

/**
 * Parse the LANGGRAPH_DEBUG environment variable
 *
 * Supported values:
 * - "true", "1", "all" - Enable all categories
 * - "false", "0", "" - Disable all (default)
 * - "graph,exec,state" - Enable specific categories
 */
function parseConfig(): LogConfig {
    const debugEnv = process.env.LANGGRAPH_DEBUG?.toLowerCase()?.trim() || ''

    // Check if disabled
    if (!debugEnv || debugEnv === 'false' || debugEnv === '0') {
        return {
            enabled: false,
            categories: new Set(),
            maxStateLength: DEFAULT_MAX_STATE_LENGTH,
            maxMessages: DEFAULT_MAX_MESSAGES,
            maxPreviewLength: DEFAULT_MAX_PREVIEW_LENGTH
        }
    }

    // Check if all enabled
    let categories: Set<LogCategory>
    if (debugEnv === 'true' || debugEnv === '1' || debugEnv === 'all') {
        categories = new Set(ALL_CATEGORIES)
    } else {
        // Parse comma-separated categories
        const requestedCategories = debugEnv.split(',').map((c) => c.trim()) as LogCategory[]
        categories = new Set(requestedCategories.filter((c) => ALL_CATEGORIES.includes(c)))
    }

    // Parse limits from ENV
    const maxStateLength = parseInt(process.env.LANGGRAPH_DEBUG_MAX_STATE || '', 10) || DEFAULT_MAX_STATE_LENGTH
    const maxMessages = parseInt(process.env.LANGGRAPH_DEBUG_MAX_MESSAGES || '', 10) || DEFAULT_MAX_MESSAGES
    const maxPreviewLength = parseInt(process.env.LANGGRAPH_DEBUG_MAX_PREVIEW || '', 10) || DEFAULT_MAX_PREVIEW_LENGTH

    return {
        enabled: categories.size > 0,
        categories,
        maxStateLength,
        maxMessages,
        maxPreviewLength
    }
}

/**
 * Get the current configuration (cached)
 */
export function getConfig(): LogConfig {
    if (!cachedConfig) {
        cachedConfig = parseConfig()
    }
    return cachedConfig
}

/**
 * Check if logging is enabled for a specific category
 */
export function isEnabled(category: LogCategory): boolean {
    const config = getConfig()
    return config.enabled && config.categories.has(category)
}

/**
 * Check if any logging is enabled
 */
export function isAnyEnabled(): boolean {
    return getConfig().enabled
}

/**
 * Get the max state length for truncation
 */
export function getMaxStateLength(): number {
    return getConfig().maxStateLength
}

/**
 * Get the max messages count
 */
export function getMaxMessages(): number {
    return getConfig().maxMessages
}

/**
 * Get the max preview length
 */
export function getMaxPreviewLength(): number {
    return getConfig().maxPreviewLength
}

/**
 * Classify performance based on duration
 */
export function classifyPerformance(durationMs: number): 'fast' | 'normal' | 'slow' | 'very_slow' {
    if (durationMs < PERF_THRESHOLDS.fast) return 'fast'
    if (durationMs < PERF_THRESHOLDS.normal) return 'normal'
    if (durationMs < PERF_THRESHOLDS.slow) return 'slow'
    return 'very_slow'
}

/**
 * Reset cached config (useful for testing)
 */
export function resetConfig(): void {
    cachedConfig = null
}
