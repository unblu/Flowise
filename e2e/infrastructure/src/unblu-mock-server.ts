import { spawn, ChildProcess } from 'child_process'
import * as http from 'http'
import * as path from 'path'
import {
    UNBLU_MOCK_HOST,
    UNBLU_MOCK_PORT,
    UNBLU_PRISM_PORT,
    UNBLU_MOCK_BASE_URL,
    UNBLU_OPENAPI_SPEC_PATH
} from './config'
import { logger } from './logger'

/**
 * Unblu API Mock Server using Prism + Proxy
 *
 * Architecture:
 * - Prism runs on internal port serving the OpenAPI spec
 * - HTTP proxy runs on external port and forwards /rest/v4/* to Prism
 *
 * This ensures the mock server behaves exactly like the real Unblu API:
 * - Requests go to: http://localhost:{port}/rest/v4/conversations/{id}/read
 * - Proxy strips /rest/v4 and forwards to Prism
 * - Prism returns mock data based on OpenAPI spec with dynamic examples
 */

let prismProcess: ChildProcess | null = null
let proxyServer: http.Server | null = null
let isStarted = false

/**
 * Start the Unblu mock server (Prism + Proxy)
 * @returns The base URL of the mock server (use this as unbluBaseUrl)
 */
export async function startUnbluMockServer(): Promise<string> {
    if (isStarted) {
        logger.info('[UnbluMock] Already started')
        return UNBLU_MOCK_BASE_URL
    }

    const openApiPath = path.resolve(__dirname, UNBLU_OPENAPI_SPEC_PATH)

    logger.info(`[UnbluMock] Starting with OpenAPI spec: ${openApiPath}`)

    // 1. Start Prism on internal port
    await startPrism(openApiPath, UNBLU_PRISM_PORT)

    // 2. Start proxy server on external port
    await startProxy(UNBLU_MOCK_PORT, UNBLU_PRISM_PORT)

    isStarted = true
    logger.info(`[UnbluMock] ✓ Mock server ready at: ${UNBLU_MOCK_BASE_URL}`)
    logger.info(`[UnbluMock]   Use as unbluBaseUrl (requests to /rest/v4/* are proxied to Prism)`)

    return UNBLU_MOCK_BASE_URL
}

/**
 * Start Prism mock server
 */
async function startPrism(openApiPath: string, port: number): Promise<void> {
    return new Promise((resolve, reject) => {
        logger.info(`[Prism] Starting on port ${port}...`)

        prismProcess = spawn(
            'npx',
            [
                '@stoplight/prism-cli',
                'mock',
                openApiPath,
                '-p',
                port.toString(),
                '--host',
                UNBLU_MOCK_HOST,
                '-d', // Dynamic mode for better examples
                '--cors',
                '--errors' // Enable strict validation - reject requests that don't match OpenAPI schema
            ],
            {
                cwd: path.resolve(__dirname, '..'),
                stdio: ['pipe', 'pipe', 'pipe'],
                shell: true
            }
        )

        let started = false
        const timeout = setTimeout(() => {
            if (!started) {
                reject(new Error('Prism failed to start within 60s timeout'))
            }
        }, 60000)

        const checkOutput = (data: Buffer) => {
            const output = data.toString()

            // Log Prism output at debug level
            if (output.includes('error') || output.includes('Error')) {
                logger.error(`[Prism] ${output.trim()}`)
            }

            if (output.includes('Prism is listening') || output.includes('listening on') || output.includes('info')) {
                if (!started) {
                    started = true
                    clearTimeout(timeout)
                    logger.info(`[Prism] ✓ Started on internal port ${port}`)
                    resolve()
                }
            }
        }

        prismProcess.stdout?.on('data', checkOutput)
        prismProcess.stderr?.on('data', checkOutput)

        prismProcess.on('error', (err) => {
            clearTimeout(timeout)
            logger.error(`[Prism] Failed to start: ${err.message}`)
            reject(new Error(`Failed to start Prism: ${err.message}`))
        })

        prismProcess.on('exit', (code) => {
            if (!started) {
                clearTimeout(timeout)
                reject(new Error(`Prism exited with code ${code} before starting`))
            }
        })
    })
}

/**
 * Start proxy server that forwards /rest/v4/* to Prism
 */
async function startProxy(externalPort: number, prismPort: number): Promise<void> {
    return new Promise((resolve, reject) => {
        logger.info(`[Proxy] Starting on port ${externalPort}...`)

        proxyServer = http.createServer((req, res) => {
            const url = req.url || '/'

            // Check if request is for /rest/v4/*
            if (url.startsWith('/rest/v4/')) {
                // Strip /rest/v4 prefix and forward to Prism
                const prismPath = url.replace('/rest/v4', '')

                const proxyReq = http.request(
                    {
                        hostname: UNBLU_MOCK_HOST,
                        port: prismPort,
                        path: prismPath,
                        method: req.method,
                        headers: req.headers
                    },
                    (proxyRes) => {
                        res.writeHead(proxyRes.statusCode || 500, proxyRes.headers)
                        proxyRes.pipe(res)
                    }
                )

                proxyReq.on('error', (err) => {
                    logger.error(`[Proxy] Error forwarding to Prism: ${err.message}`)
                    res.writeHead(502, { 'Content-Type': 'application/json' })
                    res.end(JSON.stringify({ error: 'Bad Gateway', message: err.message }))
                })

                req.pipe(proxyReq)
            } else {
                // Return 404 for non-API paths
                res.writeHead(404, { 'Content-Type': 'application/json' })
                res.end(
                    JSON.stringify({
                        error: 'Not Found',
                        message: `Path ${url} not found. Use /rest/v4/* for Unblu API endpoints.`
                    })
                )
            }
        })

        proxyServer.on('error', (err) => {
            logger.error(`[Proxy] Failed to start: ${err.message}`)
            reject(new Error(`Failed to start proxy: ${err.message}`))
        })

        proxyServer.listen(externalPort, UNBLU_MOCK_HOST, () => {
            logger.info(`[Proxy] ✓ Started on port ${externalPort}, forwarding /rest/v4/* to Prism`)
            resolve()
        })
    })
}

/**
 * Stop the Unblu mock server (both Prism and Proxy)
 */
export async function stopUnbluMockServer(): Promise<void> {
    if (!isStarted) {
        return
    }

    // Stop proxy
    if (proxyServer) {
        await new Promise<void>((resolve) => {
            proxyServer!.close(() => {
                logger.info('[Proxy] Stopped')
                resolve()
            })
        })
        proxyServer = null
    }

    // Stop Prism
    if (prismProcess) {
        prismProcess.kill('SIGTERM')
        prismProcess = null
        logger.info('[Prism] Stopped')

        // Wait for cleanup
        await new Promise((resolve) => setTimeout(resolve, 500))
    }

    isStarted = false
    logger.info('[UnbluMock] Mock server stopped')
}

/**
 * Get the mock server base URL
 */
export function getUnbluMockServerUrl(): string {
    return UNBLU_MOCK_BASE_URL
}

/**
 * Check if the mock server is running
 */
export function isUnbluMockServerRunning(): boolean {
    return isStarted && prismProcess !== null && proxyServer !== null
}

/**
 * Get Unblu mock server configuration for creating credentials
 */
export interface UnbluMockConfig {
    baseUrl: string
    apiSecret: string
}

export function getUnbluMockConfig(): UnbluMockConfig {
    return {
        baseUrl: UNBLU_MOCK_BASE_URL,
        apiSecret: 'e2e-test-api-secret'
    }
}
