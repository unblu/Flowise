import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'

export function variablesRouteTest() {
    describe('Variables Route', () => {
        const fixtureManager = new FixtureManager('Variables Route')
        const route = '/api/v1/variables'
        const workspaceId = BASE_TEST_IDS.workspaceId
        const organizationId = BASE_TEST_IDS.organizationId
        let createdVariableId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        describe(`POST ${route} - Create Variable`, () => {
            it('should create a new variable', async () => {
                const newVariable = {
                    name: 'TEST_API_VARIABLE',
                    value: 'test-api-value',
                    type: 'string',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request
                    .post(route)
                    .send(newVariable)
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.id).toBeDefined()
                expect(response.body.name).toBe('TEST_API_VARIABLE')
                expect(response.body.value).toBe('test-api-value')

                createdVariableId = response.body.id
            })

            it('should validate required fields', async () => {
                const invalidVariable = {
                    value: 'test-value'
                    // Missing 'name' field
                }

                const request = await authenticatedRequest()
                await request
                    .post(route)
                    .send(invalidVariable)
                    .expect(StatusCodes.INTERNAL_SERVER_ERROR)
            })
        })

        describe(`GET ${route} - Get All Variables`, () => {
            it('should get all variables', async () => {
                const request = await authenticatedRequest()
                const response = await request
                    .get(route)
                    .query({ workspaceId: workspaceId })
                    .expect(StatusCodes.OK)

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
                expect(response.body).toHaveProperty('data')
                expect(response.body).toHaveProperty('total')
            })
        })

        describe(`GET ${route} with ID query - Get Variable by ID`, () => {
            it('should get variable by id using query parameter', async () => {
                if (!createdVariableId) return

                const request = await authenticatedRequest()
                const response = await request
                    .get(route)
                    .query({ workspaceId: workspaceId, id: createdVariableId })
                    .expect(StatusCodes.OK)

                // getAllVariables with id filter should return an array
                expect(Array.isArray(response.body)).toBe(true)
                if (response.body.length > 0) {
                    expect(response.body[0].id).toBe(createdVariableId)
                    expect(response.body[0].name).toBe('TEST_API_VARIABLE')
                }
            })
        })

        describe(`PUT ${route}/:id - Update Variable`, () => {
            it('should update variable', async () => {
                if (!createdVariableId) return

                const updatedData = {
                    id: createdVariableId,
                    value: 'updated-api-value',
                    workspaceId: workspaceId
                }

                const request = await authenticatedRequest()
                const response = await request
                    .put(`${route}/${createdVariableId}`)
                    .send(updatedData)
                    .expect(StatusCodes.OK)

                expect(response.body).toBeDefined()
                expect(response.body.value).toBe('updated-api-value')
            })
        })

        describe(`DELETE ${route}/:id - Delete Variable`, () => {
            it('should delete variable', async () => {
                if (!createdVariableId) return

                const request = await authenticatedRequest()
                await request
                    .delete(`${route}/${createdVariableId}`)
                    .expect(StatusCodes.OK)

                // Verify deletion - should not find the variable anymore
                const verifyResponse = await request
                    .get(route)
                    .query({ workspaceId: workspaceId, id: createdVariableId })
                    .expect(StatusCodes.OK)

                // Should return empty array or array without the deleted variable
                expect(Array.isArray(verifyResponse.body)).toBe(true)
                const found = verifyResponse.body.find((v: any) => v.id === createdVariableId)
                expect(found).toBeUndefined()
            })
        })
    })
}
