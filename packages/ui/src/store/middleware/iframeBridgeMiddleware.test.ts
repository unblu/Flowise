import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createStore, applyMiddleware, AnyAction } from 'redux'
import { createIframeBridgeMiddleware } from './iframeBridgeMiddleware'
import { SET_DIRTY, REMOVE_DIRTY } from '../actions'

describe('iframeBridgeMiddleware', () => {
    let mockSendHasUnsavedChanges: ReturnType<typeof vi.fn>

    // Simple test reducer that tracks isDirty state
    const testReducer = (state = { isDirty: false }, action: AnyAction) => {
        switch (action.type) {
            case SET_DIRTY:
                return { ...state, isDirty: true }
            case REMOVE_DIRTY:
                return { ...state, isDirty: false }
            default:
                return state
        }
    }

    beforeEach(() => {
        mockSendHasUnsavedChanges = vi.fn()
    })

    describe('SET_DIRTY action', () => {
        it('should call sendHasUnsavedChanges(true) when SET_DIRTY is dispatched', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            store.dispatch({ type: SET_DIRTY })

            expect(mockSendHasUnsavedChanges).toHaveBeenCalledTimes(1)
            expect(mockSendHasUnsavedChanges).toHaveBeenCalledWith(true)
        })

        it('should update state before sending iframe event', () => {
            let stateAtEventTime: { isDirty: boolean } | null = null

            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: () => {
                    stateAtEventTime = store.getState()
                }
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            expect(store.getState().isDirty).toBe(false)
            store.dispatch({ type: SET_DIRTY })

            // State should have been updated before the event was sent
            expect(stateAtEventTime?.isDirty).toBe(true)
            expect(store.getState().isDirty).toBe(true)
        })

        it('should call sendHasUnsavedChanges(true) each time SET_DIRTY is dispatched', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            store.dispatch({ type: SET_DIRTY })
            store.dispatch({ type: SET_DIRTY })
            store.dispatch({ type: SET_DIRTY })

            expect(mockSendHasUnsavedChanges).toHaveBeenCalledTimes(3)
            expect(mockSendHasUnsavedChanges).toHaveBeenNthCalledWith(1, true)
            expect(mockSendHasUnsavedChanges).toHaveBeenNthCalledWith(2, true)
            expect(mockSendHasUnsavedChanges).toHaveBeenNthCalledWith(3, true)
        })
    })

    describe('REMOVE_DIRTY action', () => {
        it('should call sendHasUnsavedChanges(false) when REMOVE_DIRTY is dispatched', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            // First set dirty, then remove
            store.dispatch({ type: SET_DIRTY })
            mockSendHasUnsavedChanges.mockClear()

            store.dispatch({ type: REMOVE_DIRTY })

            expect(mockSendHasUnsavedChanges).toHaveBeenCalledTimes(1)
            expect(mockSendHasUnsavedChanges).toHaveBeenCalledWith(false)
        })

        it('should update state before sending iframe event', () => {
            let stateAtEventTime: { isDirty: boolean } | null = null

            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: (hasChanges) => {
                    if (!hasChanges) {
                        stateAtEventTime = store.getState()
                    }
                }
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            store.dispatch({ type: SET_DIRTY })
            expect(store.getState().isDirty).toBe(true)

            store.dispatch({ type: REMOVE_DIRTY })

            // State should have been updated before the event was sent
            expect(stateAtEventTime?.isDirty).toBe(false)
            expect(store.getState().isDirty).toBe(false)
        })
    })

    describe('action passthrough', () => {
        it('should pass through actions unchanged', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            const result = store.dispatch({ type: SET_DIRTY })

            // Redux dispatch returns the action
            expect(result).toEqual({ type: SET_DIRTY })
        })

        it('should not interfere with unrelated actions', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })

            const customReducer = (state = { value: 0 }, action: AnyAction) => {
                if (action.type === 'INCREMENT') {
                    return { value: state.value + 1 }
                }
                return state
            }

            const store = createStore(customReducer, applyMiddleware(middleware))

            store.dispatch({ type: 'INCREMENT' })
            store.dispatch({ type: 'INCREMENT' })

            expect(store.getState().value).toBe(2)
            expect(mockSendHasUnsavedChanges).not.toHaveBeenCalled()
        })
    })

    describe('dirty state sequence', () => {
        it('should handle typical workflow: make changes -> save -> make more changes', () => {
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: mockSendHasUnsavedChanges
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            // User makes changes
            store.dispatch({ type: SET_DIRTY })
            expect(mockSendHasUnsavedChanges).toHaveBeenLastCalledWith(true)

            // User saves
            store.dispatch({ type: REMOVE_DIRTY })
            expect(mockSendHasUnsavedChanges).toHaveBeenLastCalledWith(false)

            // User makes more changes
            store.dispatch({ type: SET_DIRTY })
            expect(mockSendHasUnsavedChanges).toHaveBeenLastCalledWith(true)

            // User saves again
            store.dispatch({ type: REMOVE_DIRTY })
            expect(mockSendHasUnsavedChanges).toHaveBeenLastCalledWith(false)

            expect(mockSendHasUnsavedChanges).toHaveBeenCalledTimes(4)
        })
    })

    describe('middleware factory', () => {
        it('should use default sendHasUnsavedChanges when no config provided', async () => {
            // We need to mock the iframeBridge module
            vi.resetModules()

            const mockFn = vi.fn()
            vi.doMock('../../iframeBridge', () => ({
                sendHasUnsavedChanges: mockFn
            }))

            // Re-import to get the mocked version
            const { createIframeBridgeMiddleware: createMiddleware } = await import('./iframeBridgeMiddleware')

            const middleware = createMiddleware()
            const store = createStore(testReducer, applyMiddleware(middleware))

            store.dispatch({ type: SET_DIRTY })

            expect(mockFn).toHaveBeenCalledWith(true)

            vi.doUnmock('../../iframeBridge')
        })

        it('should allow custom sendHasUnsavedChanges function', () => {
            const customFn = vi.fn()
            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: customFn
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            store.dispatch({ type: SET_DIRTY })

            expect(customFn).toHaveBeenCalledWith(true)
        })
    })

    describe('error handling', () => {
        it('should not break Redux flow if sendHasUnsavedChanges throws', () => {
            const throwingFn = vi.fn(() => {
                throw new Error('Test error')
            })

            const middleware = createIframeBridgeMiddleware({
                sendHasUnsavedChanges: throwingFn
            })
            const store = createStore(testReducer, applyMiddleware(middleware))

            // Should throw but not break Redux
            expect(() => store.dispatch({ type: SET_DIRTY })).toThrow('Test error')

            // State should still be updated (action was processed before error)
            expect(store.getState().isDirty).toBe(true)
        })
    })
})
