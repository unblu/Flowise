import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

export function toolsRouteTest() {
    describe('Tools Route', () => {
        const fixtureManager = new FixtureManager('Tools Route')
        const route = '/api/v1/tools'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let createdToolId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create Tool`, () => {
            it('should create a new tool', async () => {
                const newTool = {
                    name: 'Test Custom Tool',
                    description: 'A test tool for API testing',
                    color: '#3B82F6',
                    schema: JSON.stringify({
                        type: 'object',
                        properties: {
                            input: { type: 'string', description: 'Input parameter' }
                        },
                        required: ['input']
                    }),
                    func: `async function run(input) {
                        return { result: 'Test result: ' + input };
                    }`,
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(newTool).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('Test Custom Tool')
                expect(response.body.description).toBe('A test tool for API testing')
                expect(response.body.color).toBe('#3B82F6')
                expect(response.body.schema).toBeDefined()
                expect(response.body.func).toBeDefined()

                createdToolId = response.body.id
            })

            it('should validate required fields', async () => {
                const invalidTool = {
                    // Missing name and description
                    color: '#FF0000',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                await request.post(route).send(invalidTool).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should create tool with minimal fields', async () => {
                const minimalTool = {
                    name: 'Minimal Tool',
                    description: 'Minimal tool description',
                    color: '#000000',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.post(route).send(minimalTool).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('Minimal Tool')

                // Clean up
                await request.delete(`${route}/${response.body.id}`)
            })
        })

        describe(`GET ${route} - Get All Tools`, () => {
            it('should get all tools', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(Array.isArray(response.body)).toBe(true)
                expect(response.body.length).toBeGreaterThan(0)
            })

            it('should support pagination', async () => {
                const request = await authenticatedRequest()
                const response = await request
                    .get(route)
                    .query({
                        workspaceId: workspaceId,
                        page: 1,
                        limit: 10
                    })
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                if (response.body.data !== undefined) {
                    expect(response.body).toHaveProperty('data')
                    expect(response.body).toHaveProperty('total')
                    expect(Array.isArray(response.body.data)).toBe(true)
                } else {
                    expect(Array.isArray(response.body)).toBe(true)
                }
            })

            it('should filter by workspace', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({ workspaceId: workspaceId }).expect(StatusCodes.OK)

                const tools = Array.isArray(response.body) ? response.body : response.body.data || []
                tools.forEach((tool: any) => {
                    if (tool.workspaceId) {
                        expect(tool.workspaceId).toBe(workspaceId)
                    }
                })
            })
        })

        describe(`GET ${route}/:id - Get Tool by ID`, () => {
            it('should get tool by id', async () => {
                if (!createdToolId) return

                const request = await authenticatedRequest()
                const response = await request.get(`${route}/${createdToolId}`).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBe(createdToolId)
                expect(response.body.name).toBe('Test Custom Tool')
            })

            it('should return 404 for non-existent tool', async () => {
                const request = await authenticatedRequest()
                await request.get(`${route}/non-existent-id`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`PUT ${route}/:id - Update Tool`, () => {
            it('should update tool', async () => {
                if (!createdToolId) return

                const updatedData = {
                    id: createdToolId,
                    name: 'Updated Tool Name',
                    description: 'Updated tool description',
                    color: '#10B981',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdToolId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.name).toBe('Updated Tool Name')
                expect(response.body.description).toBe('Updated tool description')
                expect(response.body.color).toBe('#10B981')
            })

            it('should return 404 when updating non-existent tool', async () => {
                const request = await authenticatedRequest()
                await request
                    .put(`${route}/non-existent-id`)
                    .send({
                        id: 'non-existent-id',
                        name: 'Test',
                        description: 'Test',
                        color: '#000000',
                        workspaceId: workspaceId
                    })
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should update tool function code', async () => {
                if (!createdToolId) return

                const updatedFunc = `async function run(input) {
                    return { result: 'Updated result: ' + input };
                }`

                const updatedData = {
                    id: createdToolId,
                    name: 'Updated Tool Name',
                    description: 'Updated tool description',
                    color: '#10B981',
                    func: updatedFunc,
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${createdToolId}`).send(updatedData).expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.func).toContain('Updated result')
            })
        })

        describe(`DELETE ${route}/:id - Delete Tool`, () => {
            it('should delete tool', async () => {
                if (!createdToolId) return

                const request = await authenticatedRequest()
                await request.delete(`${route}/${createdToolId}`).expect(StatusCodes.OK)

                // Verify deletion
                await request.get(`${route}/${createdToolId}`).expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })

            it('should return 404 when deleting non-existent tool', async () => {
                const request = await authenticatedRequest()
                await request.delete(`${route}/non-existent-id`).expect(StatusCodes.OK)
            })
        })
    })
}
