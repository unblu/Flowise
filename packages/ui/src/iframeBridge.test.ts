import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'

describe('iframeBridge', () => {
    let mockPostMessage: ReturnType<typeof vi.fn>
    let messageListeners: ((event: MessageEvent) => void)[] = []

    beforeEach(() => {
        vi.resetModules()
        messageListeners = []

        mockPostMessage = vi.fn()

        // Reset window mocks
        vi.stubGlobal('window', {
            self: { id: 'self' },
            top: { id: 'top' }, // Different from self = in iframe
            parent: {
                postMessage: mockPostMessage
            },
            location: {
                origin: 'http://localhost:8080'
            },
            addEventListener: vi.fn((event: string, handler: (event: MessageEvent) => void) => {
                if (event === 'message') {
                    messageListeners.push(handler)
                }
            }),
            removeEventListener: vi.fn((event: string, handler: (event: MessageEvent) => void) => {
                if (event === 'message') {
                    messageListeners = messageListeners.filter((h) => h !== handler)
                }
            })
        })
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        vi.clearAllMocks()
    })

    describe('isInIframe', () => {
        it('should return false when not in iframe (window.self === window.top)', async () => {
            const sameRef = { id: 'same' }
            vi.stubGlobal('window', {
                self: sameRef,
                top: sameRef, // Same reference
                parent: { postMessage: mockPostMessage },
                location: { origin: 'http://localhost:8080' },
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            })

            const { isInIframe } = await import('./iframeBridge')
            expect(isInIframe()).toBe(false)
        })

        it('should return true when in iframe (window.self !== window.top)', async () => {
            vi.stubGlobal('window', {
                self: { id: 'self' },
                top: { id: 'top' }, // Different reference
                parent: { postMessage: mockPostMessage },
                location: { origin: 'http://localhost:8080' },
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            })

            const { isInIframe } = await import('./iframeBridge')
            expect(isInIframe()).toBe(true)
        })

        it('should return true when accessing window.top throws (cross-origin iframe)', async () => {
            vi.stubGlobal('window', {
                self: { id: 'self' },
                get top() {
                    throw new Error('SecurityError')
                },
                parent: { postMessage: mockPostMessage },
                location: { origin: 'http://localhost:8080' },
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            })

            const { isInIframe } = await import('./iframeBridge')
            expect(isInIframe()).toBe(true)
        })
    })

    describe('getProxyUrl', () => {
        it('should return window.location.origin as default when no settings', async () => {
            const { getProxyUrl } = await import('./iframeBridge')
            expect(getProxyUrl()).toBe('http://localhost:8080')
        })
    })

    describe('IFRAME_EVENTS', () => {
        it('should have correct event names', async () => {
            const { IFRAME_EVENTS } = await import('./iframeBridge')
            expect(IFRAME_EVENTS.INITIALIZE_SETTINGS).toBe('InitializeSettingsEvent')
            expect(IFRAME_EVENTS.FINISHED_INITIALIZATION).toBe('FinishedInitializationEvent')
            expect(IFRAME_EVENTS.HAS_UNSAVED_CHANGES).toBe('HasUnsavedChangesEvent')
        })
    })

    describe('sendFinishedInitialization', () => {
        it('should send FinishedInitializationEvent to parent', async () => {
            const { sendFinishedInitialization } = await import('./iframeBridge')
            sendFinishedInitialization()

            expect(mockPostMessage).toHaveBeenCalledWith(
                {
                    type: 'FinishedInitializationEvent',
                    data: true
                },
                '*'
            )
        })
    })

    describe('sendHasUnsavedChanges', () => {
        it('should send HasUnsavedChangesEvent with true', async () => {
            const { sendHasUnsavedChanges } = await import('./iframeBridge')
            sendHasUnsavedChanges(true)

            expect(mockPostMessage).toHaveBeenCalledWith(
                {
                    type: 'HasUnsavedChangesEvent',
                    data: true
                },
                '*'
            )
        })

        it('should send HasUnsavedChangesEvent with false', async () => {
            const { sendHasUnsavedChanges } = await import('./iframeBridge')
            sendHasUnsavedChanges(false)

            expect(mockPostMessage).toHaveBeenCalledWith(
                {
                    type: 'HasUnsavedChangesEvent',
                    data: false
                },
                '*'
            )
        })
    })

    describe('waitForInitialization', () => {
        it('should resolve immediately with null when not in iframe', async () => {
            const sameRef = { id: 'same' }
            vi.stubGlobal('window', {
                self: sameRef,
                top: sameRef,
                parent: { postMessage: mockPostMessage },
                location: { origin: 'http://localhost:8080' },
                addEventListener: vi.fn(),
                removeEventListener: vi.fn()
            })

            const { waitForInitialization, isInitialized, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state
            const result = await waitForInitialization()

            expect(result).toBeNull()
            expect(isInitialized()).toBe(true)
        })

        it('should send IframeReadyEvent when in iframe', async () => {
            const { waitForInitialization, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Start waiting (with short timeout)
            const promise = waitForInitialization(50)

            // Should have sent IframeReadyEvent
            expect(mockPostMessage).toHaveBeenCalledWith(
                {
                    type: 'IframeReadyEvent',
                    data: true
                },
                '*'
            )

            // Let timeout resolve
            await promise
        })

        it('should resolve with settings when InitializeSettingsEvent is received', async () => {
            const { waitForInitialization, isInitialized, getSettings, getProxyUrl, getConfigurationProperties, _resetForTesting } =
                await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Start waiting
            const promise = waitForInitialization(5000)

            // Simulate receiving InitializeSettingsEvent
            const mockSettings = {
                configurationProperties: { theme: 'dark', feature: 'enabled' },
                proxyUrl: 'https://proxy.example.com'
            }

            // Trigger the message handler
            expect(messageListeners.length).toBeGreaterThan(0)
            messageListeners.forEach((handler) => {
                handler({
                    data: {
                        type: 'InitializeSettingsEvent',
                        data: mockSettings
                    }
                } as MessageEvent)
            })

            const result = await promise

            expect(result).toEqual(mockSettings)
            expect(isInitialized()).toBe(true)
            expect(getSettings()).toEqual(mockSettings)
            expect(getProxyUrl()).toBe('https://proxy.example.com')
            expect(getConfigurationProperties()).toEqual({ theme: 'dark', feature: 'enabled' })
        })

        it('should timeout and resolve with null if no message received', async () => {
            const { waitForInitialization, isInitialized, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            const result = await waitForInitialization(50)

            expect(result).toBeNull()
            expect(isInitialized()).toBe(true)
        })

        it('should return same promise for multiple concurrent calls (singleton)', async () => {
            const { waitForInitialization, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Call waitForInitialization multiple times concurrently
            const promise1 = waitForInitialization(50)
            const promise2 = waitForInitialization(50)
            const promise3 = waitForInitialization(50)

            // All should be the same promise instance
            expect(promise1).toBe(promise2)
            expect(promise2).toBe(promise3)

            // Wait for completion
            const [result1, result2, result3] = await Promise.all([promise1, promise2, promise3])

            // All should resolve with the same value
            expect(result1).toBeNull()
            expect(result2).toBeNull()
            expect(result3).toBeNull()
        })

        it('should handle invalid settings data with null/undefined values', async () => {
            const { waitForInitialization, getSettings, getProxyUrl, getConfigurationProperties, _resetForTesting } =
                await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Start waiting
            const promise = waitForInitialization(5000)

            // Simulate receiving InitializeSettingsEvent with null/undefined values
            expect(messageListeners.length).toBeGreaterThan(0)
            messageListeners.forEach((handler) => {
                handler({
                    data: {
                        type: 'InitializeSettingsEvent',
                        data: {
                            configurationProperties: null,
                            proxyUrl: undefined
                        }
                    }
                } as MessageEvent)
            })

            const result = await promise

            // Should use defaults for null/undefined values
            expect(result).toEqual({
                configurationProperties: {},
                proxyUrl: 'http://localhost:8080' // Falls back to window.location.origin
            })
            expect(getConfigurationProperties()).toEqual({})
            expect(getProxyUrl()).toBe('http://localhost:8080')
        })

        it('should handle completely missing data in InitializeSettingsEvent', async () => {
            const { waitForInitialization, getSettings, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Start waiting
            const promise = waitForInitialization(5000)

            // Simulate receiving InitializeSettingsEvent with no data
            messageListeners.forEach((handler) => {
                handler({
                    data: {
                        type: 'InitializeSettingsEvent'
                        // data is undefined
                    }
                } as MessageEvent)
            })

            const result = await promise

            // Should use defaults
            expect(result).toEqual({
                configurationProperties: {},
                proxyUrl: 'http://localhost:8080'
            })
        })

        it('should parse JSON string postMessage data (Unblu proxy compatibility)', async () => {
            const { waitForInitialization, getSettings, getProxyUrl, _resetForTesting } = await import('./iframeBridge')
            _resetForTesting() // Reset singleton state

            // Start waiting
            const promise = waitForInitialization(5000)

            // Simulate receiving InitializeSettingsEvent as JSON string (like Unblu sends it)
            const mockSettings = {
                configurationProperties: { feature: 'test' },
                proxyUrl: 'http://localhost:7777/app/aria-ui'
            }

            messageListeners.forEach((handler) => {
                handler({
                    // Parent sends stringified JSON instead of object
                    data: JSON.stringify({
                        type: 'InitializeSettingsEvent',
                        data: mockSettings
                    })
                } as MessageEvent)
            })

            const result = await promise

            // Should parse JSON and extract settings correctly
            expect(result).toEqual(mockSettings)
            expect(getProxyUrl()).toBe('http://localhost:7777/app/aria-ui')
        })
    })

    describe('getConfigurationProperties', () => {
        it('should return null when no settings', async () => {
            const { getConfigurationProperties } = await import('./iframeBridge')
            expect(getConfigurationProperties()).toBeNull()
        })
    })

    describe('getSettings', () => {
        it('should return null when no settings', async () => {
            const { getSettings } = await import('./iframeBridge')
            expect(getSettings()).toBeNull()
        })
    })

    describe('isInitialized', () => {
        it('should return false initially', async () => {
            const { isInitialized } = await import('./iframeBridge')
            expect(isInitialized()).toBe(false)
        })
    })

    describe('default export (iframeBridge object)', () => {
        it('should export all functions via default export', async () => {
            const module = await import('./iframeBridge')
            const bridge = module.default

            expect(bridge.isInIframe).toBe(module.isInIframe)
            expect(bridge.getProxyUrl).toBe(module.getProxyUrl)
            expect(bridge.getConfigurationProperties).toBe(module.getConfigurationProperties)
            expect(bridge.getSettings).toBe(module.getSettings)
            expect(bridge.isInitialized).toBe(module.isInitialized)
            expect(bridge.sendFinishedInitialization).toBe(module.sendFinishedInitialization)
            expect(bridge.sendHasUnsavedChanges).toBe(module.sendHasUnsavedChanges)
            expect(bridge.waitForInitialization).toBe(module.waitForInitialization)
            expect(bridge.EVENTS).toBe(module.IFRAME_EVENTS)
        })
    })
})
