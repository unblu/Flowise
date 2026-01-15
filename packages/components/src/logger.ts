/**
 * Components Package Logger
 *
 * Centralized logging for the flowise-components package using Pino.
 *
 * Usage:
 *   import logger from './logger'
 *   logger.info('message')
 *   logger.error({ err: error }, 'Something went wrong')
 *   logger.debug({ data }, 'Debug info')
 *
 * Environment Variables:
 *   NODE_ENV - 'production' for JSON output, else pretty output
 *   LOG_LEVEL - Logging level (default: 'info')
 */

import pino, { Logger } from 'pino'

const isDevelopment = process.env.NODE_ENV !== 'production'
const logLevel = process.env.LOG_LEVEL || 'info'

const logger: Logger = isDevelopment
    ? pino({
          level: logLevel,
          transport: {
              target: 'pino-pretty',
              options: {
                  colorize: true,
                  translateTime: 'HH:mm:ss',
                  ignore: 'pid,hostname'
              }
          }
      })
    : pino({
          level: logLevel,
          formatters: {
              level: (label) => ({ level: label })
          },
          timestamp: pino.stdTimeFunctions.isoTime,
          base: { package: 'components' }
      })

export default logger
