import request from 'supertest'
import { config } from '../config'

/**
 * Cached authenticated agent - reused across all tests
 */
let cachedAgent: request.Agent | null = null

/**
 * Creates an authenticated supertest agent for E2E API tests.
 *
 * - Logs in with the test admin user created by e2e-infrastructure
 * - Persists cookies across requests (session management)
 * - Sets the required 'x-request-from: internal' header
 * - Caches the agent to avoid multiple login requests
 *
 * @returns Authenticated supertest agent
 */
export async function getAuthenticatedAgent(): Promise<request.Agent> {
    if (cachedAgent) {
        return cachedAgent
    }

    const agent = request.agent(config.baseUrl)

    const loginResponse = await agent
        .post('/api/v1/auth/login')
        .set('x-request-from', 'internal')
        .send({
            email: config.testUser.email,
            password: config.testUser.password
        })

    if (loginResponse.status !== 200) {
        throw new Error(
            `E2E Login failed with status ${loginResponse.status}: ${JSON.stringify(loginResponse.body)}`
        )
    }

    cachedAgent = agent
    return agent
}

/**
 * Makes an authenticated GET request.
 */
export async function authGet(route: string) {
    const agent = await getAuthenticatedAgent()
    return agent.get(route).set('x-request-from', 'internal')
}

/**
 * Makes an authenticated POST request.
 */
export async function authPost(route: string, body?: object) {
    const agent = await getAuthenticatedAgent()
    const req = agent.post(route).set('x-request-from', 'internal')
    return body ? req.send(body) : req
}

/**
 * Makes an authenticated PUT request.
 */
export async function authPut(route: string, body?: object) {
    const agent = await getAuthenticatedAgent()
    const req = agent.put(route).set('x-request-from', 'internal')
    return body ? req.send(body) : req
}

/**
 * Makes an authenticated DELETE request.
 */
export async function authDelete(route: string) {
    const agent = await getAuthenticatedAgent()
    return agent.delete(route).set('x-request-from', 'internal')
}

/**
 * Clears the cached agent (useful if session expires or for logout tests).
 */
export function clearAuthAgent() {
    cachedAgent = null
}
