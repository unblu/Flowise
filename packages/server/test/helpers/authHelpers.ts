import supertest from 'supertest'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { TEST_USER_PASSWORD } from '../fixtures'
import logger from '../../src/utils/logger'

let authAgent: supertest.Agent | null = null

/**
 * Creates an authenticated supertest agent
 * The agent automatically manages cookies and sets the x-request-from header
 * Caches the agent to avoid multiple login requests
 */
export async function authenticatedRequest() {
    // Return cached agent if available
    if (authAgent) {
        return authAgent
    }

    const app = getRunningExpressApp().app

    // Create a supertest agent that persists cookies
    const agent = supertest.agent(app)

    // Login to authenticate the agent
    const response = await agent.post('/api/v1/auth/login').send({
        email: 'test@example.com',
        password: TEST_USER_PASSWORD
    })

    // Check if login failed
    if (response.status !== 200) {
        logger.error({ status: response.status, response: response.body }, 'Login failed')
        throw new Error(`Login failed with status ${response.status}: ${JSON.stringify(response.body)}`)
    }

    logger.debug('Login successful, cookies stored in agent')

    // Create a wrapper that adds the x-request-from header to all requests
    const authenticatedAgent = {
        get: (url: string) => agent.get(url).set('x-request-from', 'internal'),
        post: (url: string) => agent.post(url).set('x-request-from', 'internal'),
        put: (url: string) => agent.put(url).set('x-request-from', 'internal'),
        delete: (url: string) => agent.delete(url).set('x-request-from', 'internal'),
        patch: (url: string) => agent.patch(url).set('x-request-from', 'internal')
    }

    // Cache the authenticated agent
    authAgent = authenticatedAgent as any

    return authenticatedAgent
}

/**
 * Clears the cached authentication agent
 * Useful for testing logout or when session expires
 */
export function clearAuthAgent() {
    authAgent = null
}
