/**
 * OpenAPI Schema Validator for Unblu API Tests using openapi-enforcer
 *
 * This utility uses openapi-enforcer to validate request bodies against
 * the Unblu OpenAPI specification. It automatically resolves $refs and
 * provides detailed error messages.
 *
 * Usage in tests:
 *
 *   import { initOpenApiValidator, validateRequest } from '../test-utils/openapi-validator'
 *
 *   beforeAll(async () => {
 *       await initOpenApiValidator()
 *   })
 *
 *   it('should send OpenAPI-compliant body for setTopic', async () => {
 *       mockSecureFetch.mockResolvedValueOnce({ ok: true, text: async () => '{}' })
 *
 *       const tools = createUnbluConversationTools({ actions: ['setTopic'], ... })
 *       await tools[0]._call({ conversationId: 'conv-123', topic: 'Test' })
 *
 *       // Extract the body that was actually sent
 *       const sentBody = JSON.parse(mockSecureFetch.mock.calls[0][1].body)
 *
 *       // Validate against OpenAPI spec - uses actual path from the spec
 *       const result = await validateRequest('POST', '/conversations/{conversationId}/setTopic', sentBody)
 *       expect(result.valid).toBe(true)
 *       expect(result.errors).toEqual([])
 *   })
 */

import * as path from 'path'

// We use dynamic import for openapi-enforcer since it's a CommonJS module
let Enforcer: any = null
let openApiInstance: any = null

// Path to the OpenAPI spec
const OPENAPI_SPEC_PATH = path.resolve(__dirname, '../../../../../api-reference/unblu-openapi.yaml')

export interface ValidationResult {
    valid: boolean
    errors: string[]
    warnings?: string[]
}

/**
 * Initialize the OpenAPI validator by loading the spec
 * Call this in beforeAll() of your test suite
 */
export async function initOpenApiValidator(): Promise<void> {
    if (openApiInstance) return

    // Dynamic import for CommonJS module
    Enforcer = (await import('openapi-enforcer')).default

    const [openapi, error, warning] = await Enforcer(OPENAPI_SPEC_PATH, {
        fullResult: true
    })

    if (error) {
        throw new Error(`Failed to load OpenAPI spec: ${error.message}`)
    }

    if (warning) {
        console.warn('OpenAPI spec warnings:', warning.message)
    }

    openApiInstance = openapi
}

/**
 * Validate a request against the OpenAPI spec
 *
 * @param method HTTP method (GET, POST, etc.)
 * @param pathPattern Path pattern from OpenAPI spec (e.g., '/conversations/{conversationId}/setTopic')
 * @param body Request body (already parsed JSON object)
 * @param pathParams Optional path parameters (e.g., { conversationId: 'conv-123' })
 */
export async function validateRequest(
    method: string,
    pathPattern: string,
    body?: any,
    pathParams?: Record<string, string>
): Promise<ValidationResult> {
    if (!openApiInstance) {
        throw new Error('OpenAPI validator not initialized. Call initOpenApiValidator() first.')
    }

    // Build the actual path by replacing path parameters
    let actualPath = pathPattern
    if (pathParams) {
        for (const [key, value] of Object.entries(pathParams)) {
            actualPath = actualPath.replace(`{${key}}`, value)
        }
    } else {
        // Use dummy values for path params if not provided
        actualPath = actualPath.replace(/\{[^}]+\}/g, 'test-id')
    }

    // Build request options - only include body for non-GET requests
    const requestOptions: any = {
        method: method.toUpperCase(),
        path: actualPath
    }

    if (method.toUpperCase() !== 'GET' && body !== undefined) {
        requestOptions.body = body
        requestOptions.headers = { 'content-type': 'application/json' }
    }

    const [req, error] = openApiInstance.request(requestOptions)

    if (error) {
        // openapi-enforcer returns an EnforcerException object
        // It has a toString() method and can contain nested errors
        const errorMessages: string[] = []

        if (typeof error === 'string') {
            errorMessages.push(error)
        } else if (error && typeof error.toString === 'function') {
            const errorStr = error.toString()
            if (errorStr && errorStr !== '[object Object]') {
                errorMessages.push(errorStr)
            }
        }

        if (errorMessages.length === 0) {
            errorMessages.push('Unknown validation error')
        }

        return {
            valid: false,
            errors: errorMessages
        }
    }

    return {
        valid: true,
        errors: []
    }
}

/**
 * Map from our tool action names to OpenAPI paths
 * This allows tests to use action names instead of remembering paths
 */
export const ACTION_TO_PATH: Record<string, { method: string; path: string }> = {
    // === Conversation Actions ===
    createConversation: { method: 'POST', path: '/conversations/create' },
    getConversation: { method: 'GET', path: '/conversations/{conversationId}/read' },
    listConversations: { method: 'POST', path: '/conversations/search' },
    endConversation: { method: 'POST', path: '/conversations/{conversationId}/end' },
    addParticipant: { method: 'POST', path: '/conversations/{conversationId}/addParticipant' },
    setAssignedAgent: { method: 'POST', path: '/conversations/{conversationId}/setAssigneePerson' },
    setTopic: { method: 'POST', path: '/conversations/{conversationId}/setTopic' },
    sendBotMessage: { method: 'POST', path: '/bots/sendMessage' },
    setRecipient: { method: 'POST', path: '/conversations/{conversationId}/setRecipient' },
    updateMetadata: { method: 'POST', path: '/conversations/{conversationId}/updateMetadata' },
    updateConfiguration: { method: 'POST', path: '/conversations/{conversationId}/updateConfiguration' },

    // === Named Area Actions ===
    readNamedArea: { method: 'GET', path: '/namedareas/{namedAreaId}/read' },
    searchNamedAreas: { method: 'POST', path: '/namedareas/search' },

    // === Agent/User Actions ===
    getUser: { method: 'GET', path: '/users/{userId}/read' },
    getUserByUsername: { method: 'GET', path: '/users/getByUsername' },
    listUsers: { method: 'POST', path: '/users/search' },
    addPersonLabels: { method: 'POST', path: '/persons/{personId}/addLabels' },

    // === Availability Actions ===
    getAgentAvailability: { method: 'GET', path: '/availability/getAgentAvailability' }
}

/**
 * Convenience function to validate a tool's request body using action name
 */
export async function validateToolRequest(action: string, body: any): Promise<ValidationResult> {
    const pathInfo = ACTION_TO_PATH[action]
    if (!pathInfo) {
        return {
            valid: false,
            errors: [`Unknown action: ${action}. Available: ${Object.keys(ACTION_TO_PATH).join(', ')}`]
        }
    }
    return validateRequest(pathInfo.method, pathInfo.path, body)
}

/**
 * Validate that the actual URL called matches the expected OpenAPI path for an action.
 * This catches bugs where the wrong endpoint is used (e.g., /bots/sendBotMessage vs /bots/sendMessage).
 *
 * @param action The action name (e.g., 'sendBotMessage')
 * @param actualUrl The actual URL that was called (from mock.calls[0][0])
 * @param pathParams Optional map of path parameter values to match against
 */
export function validateEndpointUrl(
    action: string,
    actualUrl: string,
    pathParams?: Record<string, string>
): ValidationResult {
    const pathInfo = ACTION_TO_PATH[action]
    if (!pathInfo) {
        return {
            valid: false,
            errors: [`Unknown action: ${action}. Available: ${Object.keys(ACTION_TO_PATH).join(', ')}`]
        }
    }

    // Build expected path pattern as regex
    let expectedPathPattern = pathInfo.path
    if (pathParams) {
        for (const [key, value] of Object.entries(pathParams)) {
            expectedPathPattern = expectedPathPattern.replace(`{${key}}`, value)
        }
    }
    // Convert remaining path params to regex pattern that matches any value
    expectedPathPattern = expectedPathPattern.replace(/\{[^}]+\}/g, '[^/]+')

    // The URL should contain /rest/v4/ followed by the expected path (without leading slash)
    const pathWithoutLeadingSlash = pathInfo.path.replace(/^\//, '')
    let regexPattern = pathWithoutLeadingSlash
    if (pathParams) {
        for (const [key, value] of Object.entries(pathParams)) {
            regexPattern = regexPattern.replace(`{${key}}`, value)
        }
    }
    regexPattern = regexPattern.replace(/\{[^}]+\}/g, '[^/]+')

    const regex = new RegExp(`/rest/v4/${regexPattern}(\\?|$)`)

    if (!regex.test(actualUrl)) {
        return {
            valid: false,
            errors: [
                `Endpoint URL mismatch for action '${action}':`,
                `  Expected path: ${pathInfo.path}`,
                `  Actual URL: ${actualUrl}`,
                `  Expected URL to match: /rest/v4/${pathWithoutLeadingSlash}`
            ]
        }
    }

    return {
        valid: true,
        errors: []
    }
}
