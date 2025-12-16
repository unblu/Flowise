/**
 * IFrame Bridge - Communication between Aria (iframe) and Collaboration Server (parent)
 *
 * Events:
 * - InitializeSettingsEvent (parent → iframe): Configuration properties and proxyUrl
 * - FinishedInitializationEvent (iframe → parent): Signals initialization complete
 * - HasUnsavedChangesEvent (iframe → parent): Signals unsaved changes state
 */

// Event types
export const IFRAME_EVENTS = {
    // From collaboration-server to aria
    INITIALIZE_SETTINGS: 'InitializeSettingsEvent',
    // From aria to collaboration-server
    FINISHED_INITIALIZATION: 'FinishedInitializationEvent',
    HAS_UNSAVED_CHANGES: 'HasUnsavedChangesEvent'
} as const

// Configuration received from parent
export interface IframeSettings {
    configurationProperties: {
        [key: string]: unknown
    }
    proxyUrl: string
}

interface IframeBridgeState {
    settings: IframeSettings | null
    initialized: boolean
    hasUnsavedChanges: boolean
}

// Global state
const state: IframeBridgeState = {
    settings: null,
    initialized: false,
    hasUnsavedChanges: false
}

/**
 * Check if running inside an iframe
 */
export const isInIframe = (): boolean => {
    try {
        return window.self !== window.top
    } catch (e) {
        // SecurityError = definitely in a cross-origin iframe
        return true
    }
}

/**
 * Get the proxy URL (baseURL for API calls)
 */
export const getProxyUrl = (): string => {
    return state.settings?.proxyUrl || import.meta.env.VITE_API_BASE_URL || window.location.origin
}

/**
 * Get configuration properties
 */
export const getConfigurationProperties = (): IframeSettings['configurationProperties'] | null => {
    return state.settings?.configurationProperties || null
}

/**
 * Get full settings
 */
export const getSettings = (): IframeSettings | null => {
    return state.settings
}

/**
 * Check if bridge is initialized
 */
export const isInitialized = (): boolean => {
    return state.initialized
}

/**
 * Send event to parent window
 */
const sendToParent = (type: string, data: any): void => {
    try {
        window.parent?.postMessage({ type, data }, '*')
    } catch (e) {
        console.warn('[IframeBridge] Failed to send message to parent:', e)
    }
}

/**
 * Send FinishedInitializationEvent to parent
 */
export const sendFinishedInitialization = (): void => {
    sendToParent(IFRAME_EVENTS.FINISHED_INITIALIZATION, true)
}

/**
 * Send HasUnsavedChangesEvent to parent
 */
export const sendHasUnsavedChanges = (hasChanges: boolean): void => {
    state.hasUnsavedChanges = hasChanges
    sendToParent(IFRAME_EVENTS.HAS_UNSAVED_CHANGES, hasChanges)
}

// Singleton promise to prevent multiple concurrent initializations
let initializationPromise: Promise<IframeSettings | null> | null = null

/**
 * Reset the bridge state (for testing purposes only)
 * @internal
 */
export const _resetForTesting = (): void => {
    state.settings = null
    state.initialized = false
    state.hasUnsavedChanges = false
    initializationPromise = null
}

/**
 * Wait for InitializeSettingsEvent from parent
 * Falls back to defaults if not in iframe or timeout
 */
export const waitForInitialization = (timeout = 5000): Promise<IframeSettings | null> => {
    // Return existing promise if already initializing or initialized
    if (initializationPromise) {
        return initializationPromise
    }

    initializationPromise = new Promise((resolve) => {
        // If not in iframe, resolve immediately with null (use defaults)
        if (!isInIframe()) {
            state.initialized = true
            resolve(null)
            return
        }

        let resolved = false

        const handleMessage = (event: MessageEvent) => {
            if (resolved) return

            // Handle InitializeSettingsEvent
            if (event.data?.type === IFRAME_EVENTS.INITIALIZE_SETTINGS) {
                resolved = true
                window.removeEventListener('message', handleMessage)

                const settings: IframeSettings = {
                    configurationProperties: event.data.data?.configurationProperties || {},
                    proxyUrl: event.data.data?.proxyUrl || window.location.origin
                }

                state.settings = settings
                state.initialized = true

                console.log('[IframeBridge] Received settings:', settings)
                resolve(settings)
            }
        }

        window.addEventListener('message', handleMessage)

        // Signal to parent that iframe is ready to receive settings
        sendToParent('IframeReadyEvent', true)

        // Timeout fallback - start with defaults if no message received
        setTimeout(() => {
            if (!resolved) {
                resolved = true
                window.removeEventListener('message', handleMessage)
                state.initialized = true
                console.warn('[IframeBridge] Timeout waiting for InitializeSettingsEvent, using defaults')
                resolve(null)
            }
        }, timeout)
    })

    return initializationPromise
}

// Export for use in React components
export const iframeBridge = {
    isInIframe,
    getProxyUrl,
    getConfigurationProperties,
    getSettings,
    isInitialized,
    sendFinishedInitialization,
    sendHasUnsavedChanges,
    waitForInitialization,
    EVENTS: IFRAME_EVENTS
}

export default iframeBridge
