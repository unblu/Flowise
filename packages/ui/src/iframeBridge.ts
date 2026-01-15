/**
 * IFrame Bridge - Communication between Aria (iframe) and Collaboration Server (parent)
 *
 * Events:
 * - InitializeSettingsEvent (parent → iframe): Configuration properties and proxyUrl
 * - FinishedInitializationEvent (iframe → parent): Signals initialization complete
 * - HasUnsavedChangesEvent (iframe → parent): Signals unsaved changes state
 *
 * Debug:
 * Enable "Verbose" log level in browser DevTools to see debug messages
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
        const inIframe = window.self !== window.top
        console.debug('[IframeBridge] isInIframe check:', inIframe)
        return inIframe
    } catch (e) {
        // SecurityError = definitely in a cross-origin iframe
        console.debug('[IframeBridge] isInIframe check: true (SecurityError - cross-origin iframe)')
        return true
    }
}

/**
 * Get the proxy URL (baseURL for API calls)
 */
export const getProxyUrl = (): string => {
    const fromSettings = state.settings?.proxyUrl
    const fromEnv = import.meta.env.VITE_API_BASE_URL
    const fromOrigin = window.location.origin

    const result = fromSettings || fromEnv || fromOrigin

    console.debug('[IframeBridge] getProxyUrl:', {
        fromSettings,
        fromEnv,
        fromOrigin,
        result,
        source: fromSettings ? 'settings.proxyUrl' : fromEnv ? 'VITE_API_BASE_URL' : 'window.location.origin'
    })

    return result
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
    console.debug('[IframeBridge] sendToParent:', { type, data })
    try {
        window.parent?.postMessage({ type, data }, '*')
        console.debug('[IframeBridge] postMessage sent successfully')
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
    console.debug('[IframeBridge] waitForInitialization called', { timeout, alreadyInitialized: !!initializationPromise })

    // Return existing promise if already initializing or initialized
    if (initializationPromise) {
        console.debug('[IframeBridge] Returning existing initialization promise')
        return initializationPromise
    }

    initializationPromise = new Promise((resolve) => {
        // If not in iframe, resolve immediately with null (use defaults)
        if (!isInIframe()) {
            console.debug('[IframeBridge] Not in iframe, using defaults', {
                proxyUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin
            })
            state.initialized = true
            resolve(null)
            return
        }

        console.debug('[IframeBridge] Running in iframe, waiting for InitializeSettingsEvent...')

        let resolved = false

        const handleMessage = (event: MessageEvent) => {
            if (resolved) return

            // Parse event.data if it's a JSON string (some parents send stringified data)
            let eventData = event.data
            if (typeof event.data === 'string') {
                try {
                    eventData = JSON.parse(event.data)
                    console.debug('[IframeBridge] Parsed JSON string from postMessage')
                } catch {
                    // Not valid JSON, keep as-is
                    console.debug('[IframeBridge] postMessage data is string but not valid JSON')
                }
            }

            // Log all incoming messages for debugging
            console.debug('[IframeBridge] Received postMessage:', {
                type: eventData?.type,
                origin: event.origin,
                data: eventData,
                rawDataType: typeof event.data,
                hasProxyUrl: !!eventData?.data?.proxyUrl,
                hasConfigProps: !!eventData?.data?.configurationProperties
            })

            // Handle InitializeSettingsEvent
            if (eventData?.type === IFRAME_EVENTS.INITIALIZE_SETTINGS) {
                resolved = true
                window.removeEventListener('message', handleMessage)

                const rawData = eventData.data
                console.debug('[IframeBridge] InitializeSettingsEvent raw data:', rawData)

                const settings: IframeSettings = {
                    configurationProperties: rawData?.configurationProperties || {},
                    proxyUrl: rawData?.proxyUrl || window.location.origin
                }

                state.settings = settings
                state.initialized = true

                console.debug('[IframeBridge] Settings parsed and stored:', {
                    proxyUrl: settings.proxyUrl,
                    configurationPropertiesKeys: Object.keys(settings.configurationProperties),
                    configurationProperties: settings.configurationProperties
                })

                console.log('[IframeBridge] Initialization complete with settings:', settings)
                resolve(settings)
            }
        }

        window.addEventListener('message', handleMessage)
        console.debug('[IframeBridge] Message listener registered')

        // Signal to parent that iframe is ready to receive settings
        console.debug('[IframeBridge] Sending IframeReadyEvent to parent')
        sendToParent('IframeReadyEvent', true)

        // Timeout fallback - start with defaults if no message received
        setTimeout(() => {
            if (!resolved) {
                resolved = true
                window.removeEventListener('message', handleMessage)
                state.initialized = true

                const defaultProxyUrl = import.meta.env.VITE_API_BASE_URL || window.location.origin
                console.warn('[IframeBridge] Timeout waiting for InitializeSettingsEvent, using defaults:', {
                    timeout,
                    defaultProxyUrl,
                    windowOrigin: window.location.origin,
                    viteApiBaseUrl: import.meta.env.VITE_API_BASE_URL
                })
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
