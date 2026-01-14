import pino from 'pino'

/**
 * Centralized logger for E2E tests.
 * Uses pino with pretty-print for readable console output.
 */
export const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    transport: {
        target: 'pino-pretty',
        options: {
            colorize: true,
            translateTime: 'HH:MM:ss',
            ignore: 'pid,hostname'
        }
    }
})
