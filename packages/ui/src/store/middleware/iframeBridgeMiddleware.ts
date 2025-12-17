/**
 * Redux Middleware for IFrame Bridge Events
 *
 * This middleware listens for specific Redux actions and sends corresponding
 * events to the parent frame via the iframeBridge.
 *
 * Currently handles:
 * - SET_DIRTY / REMOVE_DIRTY → HasUnsavedChangesEvent
 *
 * To add new events in the future:
 * 1. Import the action type from '../actions'
 * 2. Add a new case in the switch statement
 * 3. Call the appropriate iframeBridge function
 */

import { Middleware, Dispatch, AnyAction } from 'redux'
import { sendHasUnsavedChanges } from '../../iframeBridge'
import { SET_DIRTY, REMOVE_DIRTY } from '../actions'

/**
 * Configuration for the middleware
 * Allows overriding the sendHasUnsavedChanges function for testing
 */
export interface IframeBridgeMiddlewareConfig {
    sendHasUnsavedChanges?: (hasChanges: boolean) => void
}

/**
 * Creates the iframe bridge middleware with optional configuration
 */
export const createIframeBridgeMiddleware = (config: IframeBridgeMiddlewareConfig = {}): Middleware => {
    const sendUnsavedChanges = config.sendHasUnsavedChanges ?? sendHasUnsavedChanges

    return (store) => (next: Dispatch<AnyAction>) => (action: AnyAction) => {
        // First, let the action pass through to update the state
        const result = next(action)

        // Then, react to specific actions by sending iframe events
        switch (action.type) {
            case SET_DIRTY:
                sendUnsavedChanges(true)
                break

            case REMOVE_DIRTY:
                sendUnsavedChanges(false)
                break

            // Future events can be added here:
            // case SOME_OTHER_ACTION:
            //     sendOtherEvent(action.payload)
            //     break

            default:
                // No iframe event for this action
                break
        }

        return result
    }
}

/**
 * Default middleware instance using the real iframeBridge
 */
export const iframeBridgeMiddleware = createIframeBridgeMiddleware()

export default iframeBridgeMiddleware
