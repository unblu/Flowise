/**
 * LangGraph Logging Formatter
 *
 * JSON formatting, truncation, and sanitization utilities
 */

import logger from '../../logger'
import { BaseLogEvent, LogCategory, LogContext } from './types'
import { getMaxStateLength, getMaxPreviewLength, getMaxMessages } from './config'

/**
 * Create a base log event with common fields
 * Returns typed object that can be spread into specific event types
 */
export function createBaseEvent<C extends LogCategory, E extends string>(
    category: C,
    event: E,
    context?: LogContext
): { ts: string; cat: C; event: E; threadId?: string; chatflowId?: string } {
    return {
        ts: new Date().toISOString(),
        cat: category,
        event,
        ...(context?.threadId && { threadId: context.threadId }),
        ...(context?.chatflowId && { chatflowId: context.chatflowId })
    } as { ts: string; cat: C; event: E; threadId?: string; chatflowId?: string }
}

/**
 * Truncate a string to a maximum length
 */
export function truncate(value: string, maxLength?: number): string {
    const limit = maxLength ?? getMaxPreviewLength()
    if (value.length <= limit) {
        return value
    }
    return value.substring(0, limit) + '...[truncated]'
}

/**
 * Create a preview of any value (for logging)
 */
export function preview(value: any, maxLength?: number): string {
    if (value === null || value === undefined) {
        return String(value)
    }

    if (typeof value === 'string') {
        return truncate(value, maxLength)
    }

    if (typeof value === 'object') {
        const json = JSON.stringify(value)
        return truncate(json, maxLength)
    }

    return truncate(String(value), maxLength)
}

/**
 * Sanitize state object for logging
 * - Truncates large values
 * - Limits message count
 * - Removes sensitive/binary data
 */
export function sanitizeState(state: any): Record<string, any> {
    if (!state || typeof state !== 'object') {
        return {}
    }

    const maxStateLength = getMaxStateLength()
    const maxMessages = getMaxMessages()
    const result: Record<string, any> = {}

    for (const [key, value] of Object.entries(state)) {
        // Handle messages array specially
        if (key === 'messages' && Array.isArray(value)) {
            const messages = value.slice(0, maxMessages)
            result[key] = messages.map((msg: any) => sanitizeMessage(msg))
            if (value.length > maxMessages) {
                result[`${key}_truncated`] = true
                result[`${key}_total`] = value.length
            }
            continue
        }

        // Skip binary/base64 data
        if (typeof value === 'string' && isBase64Image(value)) {
            result[key] = '[BASE64_IMAGE_REMOVED]'
            continue
        }

        // Truncate large string values
        if (typeof value === 'string' && value.length > maxStateLength) {
            result[key] = truncate(value, maxStateLength)
            continue
        }

        // Recursively sanitize nested objects
        if (typeof value === 'object' && value !== null) {
            const json = JSON.stringify(value)
            if (json.length > maxStateLength) {
                result[key] = truncate(json, maxStateLength)
            } else {
                result[key] = value
            }
            continue
        }

        result[key] = value
    }

    return result
}

/**
 * Sanitize a single message object
 */
function sanitizeMessage(msg: any): any {
    if (!msg || typeof msg !== 'object') {
        return msg
    }

    const result: any = {}
    const maxPreview = getMaxPreviewLength()

    for (const [key, value] of Object.entries(msg)) {
        // Remove base64 images from content
        if (key === 'content') {
            if (typeof value === 'string') {
                if (isBase64Image(value)) {
                    result[key] = '[BASE64_IMAGE_REMOVED]'
                } else {
                    result[key] = truncate(value, maxPreview * 2) // Allow longer content for messages
                }
            } else if (Array.isArray(value)) {
                // Handle multi-modal content
                result[key] = value.map((item: any) => {
                    if (item?.type === 'image_url' || item?.image_url) {
                        return { type: 'image', removed: true }
                    }
                    if (typeof item === 'string') {
                        return truncate(item, maxPreview)
                    }
                    return item
                })
            } else {
                result[key] = value
            }
            continue
        }

        // Keep other fields as-is but truncate if needed
        if (typeof value === 'string') {
            result[key] = truncate(value, maxPreview)
        } else {
            result[key] = value
        }
    }

    return result
}

/**
 * Check if a string looks like base64 image data
 */
function isBase64Image(value: string): boolean {
    return value.startsWith('data:image/') || (value.length > 1000 && /^[A-Za-z0-9+/=]+$/.test(value.substring(0, 100)))
}

/**
 * Log a formatted event
 * Uses Pino's structured logging - object first, message second
 */
export function logEvent(event: BaseLogEvent & { data?: any; nodeId?: string }): void {
    const { cat, event: eventName, ...rest } = event
    logger.info({ langgraph: { cat, event: eventName, ...rest } }, `[LangGraph:${cat}] ${eventName}`)
}

/**
 * Extract keys from an object safely
 */
export function safeKeys(obj: any): string[] {
    if (!obj || typeof obj !== 'object') {
        return []
    }
    return Object.keys(obj)
}

/**
 * Count items in an array safely
 */
export function safeLength(arr: any): number {
    if (!Array.isArray(arr)) {
        return 0
    }
    return arr.length
}
