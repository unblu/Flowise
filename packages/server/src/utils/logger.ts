import pino, { Logger } from 'pino'
import { NextFunction, Request, Response } from 'express'

const isDevelopment = process.env.NODE_ENV !== 'production'
const logLevel = process.env.LOG_LEVEL || 'info'

/**
 * Pino Logger für Flowise Server
 *
 * Development: Pretty-Output mit Farben und Zeitstempel
 * Production: JSON-Output für Kubernetes Log-Aggregation
 */
const logger: Logger = isDevelopment
    ? pino({
          level: logLevel,
          transport: {
              target: 'pino-pretty',
              options: {
                  colorize: true,
                  translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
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
          base: { package: 'server' }
      })

/**
 * Express Request Logging Middleware
 *
 * Logs API requests with method, URL and sanitized body.
 * Filters out noisy endpoints (icons, ping).
 */
export function expressRequestLogger(req: Request, res: Response, next: NextFunction): void {
    const unwantedLogURLs = ['/api/v1/node-icon/', '/api/v1/components-credentials-icon/', '/api/v1/ping']

    if (/\/api\/v1\//i.test(req.url) && !unwantedLogURLs.some((url) => new RegExp(url, 'i').test(req.url))) {
        // Sanitize request body - mask sensitive fields
        const sanitizedBody = { ...req.body }
        if (sanitizedBody.password) {
            sanitizedBody.password = '********'
        }

        const getRequestEmoji = (method: string) => {
            const requestEmojis: Record<string, string> = {
                GET: '⬇️',
                POST: '⬆️',
                PUT: '🖊',
                DELETE: '❌',
                OPTION: '🔗'
            }
            return requestEmojis[method] || '?'
        }

        const message = `${getRequestEmoji(req.method)} ${req.method} ${req.url}`

        if (req.method !== 'GET') {
            // Non-GET requests logged at info level with full metadata
            logger.info(
                {
                    request: {
                        method: req.method,
                        url: req.url,
                        body: sanitizedBody,
                        query: req.query,
                        params: req.params
                    }
                },
                message
            )
        } else {
            // GET requests logged at debug level (less verbose)
            logger.debug(
                {
                    request: {
                        method: req.method,
                        url: req.url,
                        query: req.query
                    }
                },
                message
            )
        }
    }

    next()
}

export default logger
