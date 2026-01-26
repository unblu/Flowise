import * as http from 'http'
import { logger } from './logger'

/**
 * Local HTTPBin Mock Server
 *
 * Provides a local replacement for httpbin.org to make HTTP tests stable and fast.
 * Implements only the endpoints actually used in E2E tests.
 */

let server: http.Server | null = null
let isStarted = false

// Default port for HTTPBin mock
const HTTPBIN_MOCK_PORT = 4020

/**
 * Start the HTTPBin mock server
 * @returns The base URL of the mock server
 */
export async function startHttpBinMockServer(port: number = HTTPBIN_MOCK_PORT): Promise<string> {
    if (isStarted) {
        logger.info('[HttpBinMock] Already started')
        return `http://localhost:${port}`
    }

    return new Promise((resolve, reject) => {
        server = http.createServer((req, res) => {
            const url = new URL(req.url || '/', `http://localhost:${port}`)
            const path = url.pathname

            // Set CORS headers
            res.setHeader('Access-Control-Allow-Origin', '*')
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

            // Handle OPTIONS preflight
            if (req.method === 'OPTIONS') {
                res.writeHead(200)
                res.end()
                return
            }

            // Route handlers
            const statusMatch = path.match(/^\/status\/(\d+)$/)

            if (path === '/get' && req.method === 'GET') {
                handleGetEndpoint(req, res, url)
            } else if (path === '/post' && req.method === 'POST') {
                handlePostEndpoint(req, res, url)
            } else if (path === '/headers' && req.method === 'GET') {
                handleHeadersEndpoint(req, res)
            } else if (path === '/html' && req.method === 'GET') {
                handleHtmlEndpoint(req, res)
            } else if (statusMatch && req.method === 'GET') {
                const statusCode = parseInt(statusMatch[1], 10)
                res.writeHead(statusCode, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ status: statusCode }))
            } else {
                res.writeHead(404, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Not Found', path }))
            }
        })

        server.on('error', (err) => {
            logger.error(`[HttpBinMock] Failed to start: ${err.message}`)
            reject(new Error(`Failed to start HTTPBin mock: ${err.message}`))
        })

        server.listen(port, 'localhost', () => {
            isStarted = true
            logger.info(`[HttpBinMock] ✓ Started on port ${port}`)
            resolve(`http://localhost:${port}`)
        })
    })
}

/**
 * Stop the HTTPBin mock server
 */
export async function stopHttpBinMockServer(): Promise<void> {
    if (!isStarted || !server) {
        return
    }

    return new Promise((resolve) => {
        server!.close(() => {
            isStarted = false
            server = null
            logger.info('[HttpBinMock] Stopped')
            resolve()
        })
    })
}

/**
 * Get the HTTPBin mock server URL
 */
export function getHttpBinMockUrl(port: number = HTTPBIN_MOCK_PORT): string {
    return `http://localhost:${port}`
}

/**
 * Check if the mock server is running
 */
export function isHttpBinMockRunning(): boolean {
    return isStarted && server !== null
}

// =============================================================================
// Endpoint Handlers (mimicking httpbin.org responses)
// =============================================================================

function handleGetEndpoint(req: http.IncomingMessage, res: http.ServerResponse, url: URL): void {
    const response = {
        args: Object.fromEntries(url.searchParams),
        headers: req.headers,
        origin: '127.0.0.1',
        url: url.href
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(response, null, 2))
}

function handlePostEndpoint(req: http.IncomingMessage, res: http.ServerResponse, url: URL): void {
    let body = ''

    req.on('data', (chunk) => {
        body += chunk.toString()
    })

    req.on('end', () => {
        let json: any = null
        let data = body

        try {
            json = JSON.parse(body)
            data = ''
        } catch {
            // Not JSON, keep as data string
        }

        const response = {
            args: Object.fromEntries(url.searchParams),
            data,
            files: {},
            form: {},
            headers: req.headers,
            json,
            origin: '127.0.0.1',
            url: url.href
        }

        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(response, null, 2))
    })
}

function handleHeadersEndpoint(req: http.IncomingMessage, res: http.ServerResponse): void {
    const response = {
        headers: req.headers
    }

    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(response, null, 2))
}

function handleHtmlEndpoint(_req: http.IncomingMessage, res: http.ServerResponse): void {
    const html = `<!DOCTYPE html>
<html>
<head>
    <title>Herman Melville - Moby-Dick</title>
</head>
<body>
    <h1>Herman Melville - Moby-Dick</h1>
    <p>
        Availing himself of the mild, summer-cool weather that now reigned in these latitudes,
        and in preparation for the peculiarly active pursuits shortly to be anticipated, Perth,
        the begrimed, blistered old blacksmith, had not removed his portable forge to the hold again,
        after concluding his contributory work for Ahab's leg, but still retained it on deck,
        fast lashed to ringbolts by the foremast; being now almost incessantly invoked by the
        headsmen, and harpooneers, and bowsmen to do some little job for them; altering, or
        repairing, or new shaping their various weapons and boat furniture.
    </p>
</body>
</html>`

    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(html)
}
