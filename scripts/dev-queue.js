#!/usr/bin/env node
/**
 * Development startup script with Worker support
 *
 * This script:
 * 1. Checks if Redis is running on port 6379
 * 2. If not, and Docker is available, starts Redis via docker-compose
 * 3. Starts the dev server with MODE=queue
 * 4. Starts a worker process in parallel
 *
 * Usage: node scripts/dev-queue.js
 *        pnpm dev:queue
 *
 * Environment Variables (from packages/server/.env):
 * - REDIS_HOST (default: localhost)
 * - REDIS_PORT (default: 6379)
 * - MODE is automatically set to 'queue'
 */

const { spawn, execSync } = require('child_process')
const net = require('net')
const path = require('path')
const fs = require('fs')

const REDIS_HOST = process.env.REDIS_HOST || 'localhost'
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379', 10)
const DOCKER_COMPOSE_FILE = 'docker-compose.aria.yml'

// Colors for console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m'
}

function log(prefix, color, message) {
    const timestamp = new Date().toLocaleTimeString()
    console.log(`${color}[${prefix}]${colors.reset} ${timestamp} ${message}`)
}

/**
 * Check if a port is reachable
 */
function checkPort(host, port, timeout = 1000) {
    return new Promise((resolve) => {
        const socket = new net.Socket()

        const onError = () => {
            socket.destroy()
            resolve(false)
        }

        socket.setTimeout(timeout)
        socket.once('error', onError)
        socket.once('timeout', onError)

        socket.connect(port, host, () => {
            socket.end()
            resolve(true)
        })
    })
}

/**
 * Check if Docker is available
 */
function isDockerAvailable() {
    try {
        execSync('docker info', { stdio: 'ignore' })
        return true
    } catch {
        return false
    }
}

/**
 * Check if docker-compose file exists
 */
function dockerComposeFileExists() {
    const filePath = path.join(process.cwd(), DOCKER_COMPOSE_FILE)
    return fs.existsSync(filePath)
}

/**
 * Start Redis via docker-compose
 */
function startRedis() {
    log('REDIS', colors.cyan, 'Starting Redis via docker-compose...')
    try {
        execSync(`docker-compose -f ${DOCKER_COMPOSE_FILE} up -d redis`, {
            stdio: 'inherit',
            cwd: process.cwd()
        })
        return true
    } catch (error) {
        log('REDIS', colors.red, `Failed to start Redis: ${error.message}`)
        return false
    }
}

/**
 * Wait for Redis to be ready
 */
async function waitForRedis(maxAttempts = 30, intervalMs = 500) {
    log('REDIS', colors.cyan, 'Waiting for Redis to be ready...')
    for (let i = 0; i < maxAttempts; i++) {
        if (await checkPort(REDIS_HOST, REDIS_PORT)) {
            log('REDIS', colors.green, 'Redis is ready!')
            return true
        }
        await new Promise((resolve) => setTimeout(resolve, intervalMs))
    }
    log('REDIS', colors.yellow, 'Redis did not become ready in time')
    return false
}

/**
 * Load environment variables from packages/server/.env
 */
function loadServerEnv() {
    const envPath = path.join(process.cwd(), 'packages', 'server', '.env')
    if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf-8')
        const lines = envContent.split('\n')
        for (const line of lines) {
            const trimmed = line.trim()
            if (trimmed && !trimmed.startsWith('#')) {
                const [key, ...valueParts] = trimmed.split('=')
                if (key && valueParts.length > 0) {
                    const value = valueParts.join('=').replace(/^['"]|['"]$/g, '')
                    // Don't override existing env vars
                    if (!process.env[key]) {
                        process.env[key] = value
                    }
                }
            }
        }
        log('ENV', colors.green, 'Loaded environment from packages/server/.env')
    } else {
        log('ENV', colors.yellow, 'No .env file found at packages/server/.env')
    }
}

/**
 * Start the dev server with MODE=queue
 */
function startDevServer() {
    log('SERVER', colors.blue, 'Starting dev server with MODE=queue...')

    const serverProcess = spawn('pnpm', ['turbo', 'run', 'dev', '--parallel', '--no-cache'], {
        stdio: ['inherit', 'pipe', 'pipe'],
        shell: true,
        cwd: process.cwd(),
        env: {
            ...process.env,
            MODE: 'queue',
            FORCE_COLOR: '1'
        }
    })

    // Prefix server output
    serverProcess.stdout?.on('data', (data) => {
        const lines = data.toString().split('\n').filter(Boolean)
        lines.forEach((line) => {
            console.log(`${colors.blue}[SERVER]${colors.reset} ${line}`)
        })
    })

    serverProcess.stderr?.on('data', (data) => {
        const lines = data.toString().split('\n').filter(Boolean)
        lines.forEach((line) => {
            console.log(`${colors.blue}[SERVER]${colors.reset} ${line}`)
        })
    })

    return serverProcess
}

/**
 * Wait for the server to be ready before starting the worker
 */
async function waitForServer(maxAttempts = 60, intervalMs = 2000) {
    const port = process.env.PORT || 3000
    log('WORKER', colors.magenta, `Waiting for server on port ${port}...`)

    for (let i = 0; i < maxAttempts; i++) {
        if (await checkPort('localhost', parseInt(port, 10))) {
            log('WORKER', colors.green, 'Server is ready!')
            return true
        }
        await new Promise((resolve) => setTimeout(resolve, intervalMs))
    }
    log('WORKER', colors.yellow, 'Server did not become ready in time, starting worker anyway...')
    return false
}

/**
 * Start the worker process
 */
function startWorker() {
    log('WORKER', colors.magenta, 'Starting worker process...')

    const workerProcess = spawn(
        'node',
        ['packages/server/bin/run', 'worker'],
        {
            stdio: ['inherit', 'pipe', 'pipe'],
            cwd: process.cwd(),
            env: {
                ...process.env,
                MODE: 'queue',
                FORCE_COLOR: '1'
            }
        }
    )

    // Prefix worker output
    workerProcess.stdout?.on('data', (data) => {
        const lines = data.toString().split('\n').filter(Boolean)
        lines.forEach((line) => {
            console.log(`${colors.magenta}[WORKER]${colors.reset} ${line}`)
        })
    })

    workerProcess.stderr?.on('data', (data) => {
        const lines = data.toString().split('\n').filter(Boolean)
        lines.forEach((line) => {
            console.log(`${colors.magenta}[WORKER]${colors.reset} ${line}`)
        })
    })

    return workerProcess
}

/**
 * Main function
 */
async function main() {
    console.log(`
${colors.bright}╔══════════════════════════════════════════════════════════════╗
║           Flowise Development Mode with Worker               ║
║                                                              ║
║  This starts:                                                ║
║  • Redis (via Docker if not running)                         ║
║  • Server with MODE=queue                                    ║
║  • Worker process                                            ║
╚══════════════════════════════════════════════════════════════╝${colors.reset}
`)

    // Load server .env
    loadServerEnv()

    // Check/Start Redis
    log('REDIS', colors.cyan, 'Checking Redis availability...')
    const redisRunning = await checkPort(REDIS_HOST, REDIS_PORT)

    if (redisRunning) {
        log('REDIS', colors.green, `Redis is already running on ${REDIS_HOST}:${REDIS_PORT}`)
    } else {
        log('REDIS', colors.yellow, `Redis is not running on ${REDIS_HOST}:${REDIS_PORT}`)

        if (!isDockerAvailable()) {
            log('REDIS', colors.red, 'Docker is not available. Cannot start Redis.')
            log('REDIS', colors.red, 'Please start Redis manually or install Docker.')
            process.exit(1)
        }

        if (!dockerComposeFileExists()) {
            log('REDIS', colors.red, `${DOCKER_COMPOSE_FILE} not found.`)
            process.exit(1)
        }

        if (!startRedis()) {
            log('REDIS', colors.red, 'Failed to start Redis. Exiting.')
            process.exit(1)
        }

        if (!await waitForRedis()) {
            log('REDIS', colors.red, 'Redis failed to start. Exiting.')
            process.exit(1)
        }
    }

    console.log('')

    // Start the dev server
    const serverProcess = startDevServer()

    // Wait for server to be ready, then start worker
    await waitForServer()
    const workerProcess = startWorker()

    // Track child processes for cleanup
    const processes = [serverProcess, workerProcess]

    // Handle cleanup on exit
    const cleanup = (signal) => {
        log('MAIN', colors.yellow, `Received ${signal}, shutting down...`)
        processes.forEach((proc) => {
            if (proc && !proc.killed) {
                proc.kill(signal)
            }
        })
    }

    process.on('SIGINT', () => cleanup('SIGINT'))
    process.on('SIGTERM', () => cleanup('SIGTERM'))

    // Handle process exits
    serverProcess.on('close', (code) => {
        log('SERVER', colors.blue, `Server process exited with code ${code}`)
        if (workerProcess && !workerProcess.killed) {
            workerProcess.kill()
        }
        process.exit(code || 0)
    })

    workerProcess.on('close', (code) => {
        log('WORKER', colors.magenta, `Worker process exited with code ${code}`)
    })

    serverProcess.on('error', (error) => {
        log('SERVER', colors.red, `Server error: ${error.message}`)
    })

    workerProcess.on('error', (error) => {
        log('WORKER', colors.red, `Worker error: ${error.message}`)
    })
}

main().catch((error) => {
    console.error('Error:', error)
    process.exit(1)
})
