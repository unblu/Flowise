/**
 * LangGraph Observability Configuration
 *
 * Follows the same pattern as logging/config.ts for environment-based configuration
 * with caching for performance.
 */

import { ObservabilityConfig } from './types'

// Default configuration values
const DEFAULT_CONFIG: ObservabilityConfig = {
    enabled: false,
    maxTracesPerSession: 50,
    maxSessions: 100,
    sessionTtlMs: 3600000 // 1 hour
}

// Cached configuration
let cachedConfig: ObservabilityConfig | null = null

/**
 * Parse environment variables to build configuration
 */
function parseConfig(): ObservabilityConfig {
    const enabledEnv = process.env.LANGGRAPH_OBSERVABILITY
    const enabled = enabledEnv === 'true' || enabledEnv === '1'

    const maxTracesPerSession = parseInt(process.env.LANGGRAPH_OBSERVABILITY_MAX_TRACES || '', 10)
    const maxSessions = parseInt(process.env.LANGGRAPH_OBSERVABILITY_MAX_SESSIONS || '', 10)
    const sessionTtlMs = parseInt(process.env.LANGGRAPH_OBSERVABILITY_TTL_MS || '', 10)

    return {
        enabled,
        maxTracesPerSession: isNaN(maxTracesPerSession) ? DEFAULT_CONFIG.maxTracesPerSession : maxTracesPerSession,
        maxSessions: isNaN(maxSessions) ? DEFAULT_CONFIG.maxSessions : maxSessions,
        sessionTtlMs: isNaN(sessionTtlMs) ? DEFAULT_CONFIG.sessionTtlMs : sessionTtlMs
    }
}

/**
 * Get the current observability configuration.
 * Configuration is cached after first parse.
 */
export function getObservabilityConfig(): ObservabilityConfig {
    if (!cachedConfig) {
        cachedConfig = parseConfig()
    }
    return cachedConfig
}

/**
 * Check if observability is enabled.
 * This is the primary check used throughout the codebase.
 */
export function isObservabilityEnabled(): boolean {
    return getObservabilityConfig().enabled
}

/**
 * Reset the cached configuration.
 * Useful for testing or when environment variables change.
 */
export function resetObservabilityConfig(): void {
    cachedConfig = null
}

/**
 * Get a human-readable description of the current configuration.
 * Useful for logging at startup.
 */
export function getConfigDescription(): string {
    const config = getObservabilityConfig()
    if (!config.enabled) {
        return 'LangGraph Observability: disabled'
    }
    return `LangGraph Observability: enabled (maxTraces=${config.maxTracesPerSession}, maxSessions=${config.maxSessions}, ttl=${config.sessionTtlMs}ms)`
}
