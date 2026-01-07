import { waitForInitialization } from '@/iframeBridge'
import { getBasename } from '@/config'

/**
 * Bootstrap script to handle dynamic base path initialization.
 * 
 * This script waits for the IFrame bridge to initialize (receiving configuration from parent)
 * BEFORE loading the main application. This ensures that the <base> tag is set correctly
 * so that all relative assets (chunks, images, etc.) are loaded from the correct path.
 */
/**
 * Detect base path from window.location using heuristics.
 * Ported from original index.html inline script.
 */
function detectBaseFromLocation(): string {
    const pathname = window.location.pathname
    let basePath = ''

    // Method 1: Try to determine base from document URL by finding known app paths
    const knownAppPaths = ['/v2/', '/canvas/', '/agentcanvas/', '/chatflows/', '/agentflows/']

    for (const path of knownAppPaths) {
        const idx = pathname.indexOf(path)
        if (idx > 0) {
            basePath = pathname.substring(0, idx + 1)
            return basePath
        }
    }

    // Method 2: If no known path found, check if we're at a deep path with UUID
    if (!basePath) {
        // Match patterns like /app/aria-ui/v2/agentcanvas/123-456-789
        const match = pathname.match(/^(.*?\/)[a-z0-9-]+\/[a-f0-9-]{36}/i)
        if (match) {
            basePath = match[1]
            return basePath
        }
    }

    // Method 3: Fall back to current directory if at root-like path
    if (!basePath && pathname !== '/' && pathname !== '/index.html') {
        // Remove trailing segments that look like routes
        const segments = pathname.split('/').filter(Boolean)
        if (segments.length > 0) {
            // Keep only the first segment(s) that don't look like routes
            const routePatterns = /^(v2|canvas|agentcanvas|chatflows|agentflows|marketplaces|credentials|tools|apikey|variables|document-stores|assistants|executions|account|users|roles|workspaces|logs|files|datasets|evaluations|evaluators)$/i
            for (let j = 0; j < segments.length; j++) {
                if (routePatterns.test(segments[j])) {
                    basePath = '/' + segments.slice(0, j).join('/') + '/'
                    return basePath
                }
            }
        }
    }

    return basePath
}

async function bootstrap() {
    console.log('[Bootstrap] Starting initialization...')

    try {
        // Wait for iframe initialization (or immediate resolve if not in iframe)
        // This ensures gets the proxyUrl from the parent if running in IFrame
        await waitForInitialization()

        // Dynamically import the main application
        await import('./index.tsx')

    } catch (error) {
        console.error('[Bootstrap] Initialization failed:', error)
    }
}

bootstrap()
