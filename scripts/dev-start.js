#!/usr/bin/env node
/**
 * Smart dev startup script
 *
 * This script:
 * 1. Checks if Redis is running on port 6379
 * 2. If not, and Docker is available, starts Redis via docker-compose
 * 3. Starts the dev server with turbo
 *
 * Usage: node scripts/dev-start.js
 */

const { spawn, execSync } = require('child_process')
const net = require('net')
const path = require('path')

const REDIS_HOST = process.env.REDIS_HOST || 'localhost'
const REDIS_PORT = parseInt(process.env.REDIS_PORT || '6379', 10)
const DOCKER_COMPOSE_FILE = 'docker-compose.aria.yml'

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
    const fs = require('fs')
    const filePath = path.join(process.cwd(), DOCKER_COMPOSE_FILE)
    return fs.existsSync(filePath)
}

/**
 * Start Redis via docker-compose
 */
function startRedis() {
    console.log('🐳 Starting Redis via docker-compose...')
    try {
        execSync(`docker-compose -f ${DOCKER_COMPOSE_FILE} up -d redis`, {
            stdio: 'inherit',
            cwd: process.cwd()
        })
        return true
    } catch (error) {
        console.error('❌ Failed to start Redis:', error.message)
        return false
    }
}

/**
 * Wait for Redis to be ready
 */
async function waitForRedis(maxAttempts = 30, intervalMs = 500) {
    console.log('⏳ Waiting for Redis to be ready...')
    for (let i = 0; i < maxAttempts; i++) {
        if (await checkPort(REDIS_HOST, REDIS_PORT)) {
            console.log('✅ Redis is ready!')
            return true
        }
        await new Promise((resolve) => setTimeout(resolve, intervalMs))
    }
    console.warn('⚠️  Redis did not become ready in time, continuing anyway...')
    return false
}

/**
 * Start the dev server
 */
function startDev() {
    console.log('🚀 Starting dev server...\n')

    const turbo = spawn('pnpm', ['turbo', 'run', 'dev', '--parallel', '--no-cache'], {
        stdio: 'inherit',
        shell: true,
        cwd: process.cwd()
    })

    turbo.on('error', (error) => {
        console.error('Failed to start dev server:', error)
        process.exit(1)
    })

    turbo.on('close', (code) => {
        process.exit(code || 0)
    })

    // Forward signals to child process
    process.on('SIGINT', () => turbo.kill('SIGINT'))
    process.on('SIGTERM', () => turbo.kill('SIGTERM'))
}

/**
 * Main function
 */
async function main() {
    console.log('🔍 Checking Redis availability...\n')

    const redisRunning = await checkPort(REDIS_HOST, REDIS_PORT)

    if (redisRunning) {
        console.log(`✅ Redis is already running on ${REDIS_HOST}:${REDIS_PORT}\n`)
    } else {
        console.log(`❌ Redis is not running on ${REDIS_HOST}:${REDIS_PORT}`)

        if (!isDockerAvailable()) {
            console.log('⚠️  Docker is not available. Continuing without Redis...')
            console.log('   (Some features like scheduled jobs may not work)\n')
        } else if (!dockerComposeFileExists()) {
            console.log(`⚠️  ${DOCKER_COMPOSE_FILE} not found. Continuing without Redis...`)
            console.log('   (Some features like scheduled jobs may not work)\n')
        } else {
            if (startRedis()) {
                await waitForRedis()
            }
        }
    }

    startDev()
}

main().catch((error) => {
    console.error('Error:', error)
    process.exit(1)
})
