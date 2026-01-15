import { waitForInitialization } from '@/iframeBridge'

/**
 * Bootstrap script to handle dynamic base path initialization.
 *
 * This script waits for the IFrame bridge to initialize (receiving configuration from parent)
 * BEFORE loading the main application. This ensures that the <base> tag is set correctly
 * so that all relative assets (chunks, images, etc.) are loaded from the correct path.
 *
 * Note: The actual base path detection happens in index.html (inline script) which runs
 * before any JavaScript modules are loaded. This bootstrap script only handles the
 * IFrame initialization timing.
 */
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
