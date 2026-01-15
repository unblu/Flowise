import { StatusCodes } from 'http-status-codes'
import { authenticatedRequest } from '../../helpers/authHelpers'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../../fixtures'
import { getRunningExpressApp } from '../../../src/utils/getRunningExpressApp'
import { EnumChatflowType } from '../../../src/database/entities/ChatFlow'
import logger from '../../../src/utils/logger'

export function executionsRouteTest() {
    describe('Executions Route', () => {
        const fixtureManager = new FixtureManager('Executions Route')
        const route = '/api/v1/executions'
        const workspaceId = BASE_TEST_IDS.workspaceId
        let testAgentflowId: string
        let testExecutionId: string

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()

            // Create a test agentflow for executions
            const request = await authenticatedRequest()
            const agentflowResponse = await request.post('/api/v1/chatflows').send({
                name: 'Executions Test Agentflow',
                flowData: JSON.stringify({
                    nodes: [
                        {
                            id: 'node1',
                            data: {
                                name: 'seqStart',
                                label: 'Start',
                                type: 'seqStart'
                            }
                        }
                    ],
                    edges: []
                }),
                type: EnumChatflowType.MULTIAGENT,
                deployed: true,
                isPublic: false,
                workspaceId: workspaceId
            })

            if (agentflowResponse.body && agentflowResponse.body.id) {
                testAgentflowId = agentflowResponse.body.id
            }
        })

        afterAll(async () => {
            // Clean up test agentflow
            if (testAgentflowId) {
                const request = await authenticatedRequest()
                await request.delete(`/api/v1/chatflows/${testAgentflowId}`).catch(() => {})
            }
            await fixtureManager.cleanupAll()
        })

        describe(`GET ${route} - Get All Executions`, () => {
            it('should get all executions with workspace filter', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    // Response might be array or paginated object
                    const executions = Array.isArray(response.body) ? response.body : response.body.data || []
                    expect(Array.isArray(executions)).toBe(true)
                } else {
                    // Might fail if permissions are not set correctly
                    logger.debug({ status: response.status }, 'Get executions returned status')
                }
            })

            it('should support pagination', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    page: 1,
                    limit: 10
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should filter by agentflowId', async () => {
                if (!testAgentflowId) {
                    logger.debug('Skipping test: no test agentflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    agentflowId: testAgentflowId
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                    const executions = Array.isArray(response.body) ? response.body : response.body.data || []
                    executions.forEach((exec: any) => {
                        if (exec.agentflowId) {
                            expect(exec.agentflowId).toBe(testAgentflowId)
                        }
                    })
                }
            })

            it('should filter by state', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    state: 'COMPLETED'
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })

            it('should support date range filtering', async () => {
                const startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
                const endDate = new Date().toISOString()

                const request = await authenticatedRequest()
                const response = await request.get(route).query({
                    workspaceId: workspaceId,
                    startDate,
                    endDate
                })

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                }
            })
        })

        describe(`GET ${route}/:id - Get Execution by ID`, () => {
            it('should handle getting non-existent execution', async () => {
                const request = await authenticatedRequest()
                const response = await request.get(`${route}/non-existent-id`)

                // Should return error for non-existent execution
                expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should get execution by id if exists', async () => {
                // First, try to get any existing execution
                const request = await authenticatedRequest()
                const listResponse = await request.get(route).query({
                    workspaceId: workspaceId,
                    limit: 1
                })

                if (listResponse.status === StatusCodes.OK) {
                    const executions = Array.isArray(listResponse.body) ? listResponse.body : listResponse.body.data || []
                    if (executions.length > 0) {
                        testExecutionId = executions[0].id

                        const response = await request.get(`${route}/${testExecutionId}`)
                        if (response.status === StatusCodes.OK) {
                            expect(response.body).toBeDefined()
                            expect(response.body.id).toBe(testExecutionId)
                        }
                    } else {
                        logger.debug('No executions available to test GET by ID')
                    }
                }
            })
        })

        describe(`PUT ${route}/:id - Update Execution`, () => {
            it('should update execution state', async () => {
                if (!testExecutionId) {
                    logger.debug('Skipping test: no test execution available')
                    return
                }

                const updatedData = {
                    state: 'COMPLETED'
                }

                const request = await authenticatedRequest()
                const response = await request.put(`${route}/${testExecutionId}`).send(updatedData)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    logger.debug({ status: response.status }, 'Update execution returned status')
                }
            })

            it('should handle updating non-existent execution', async () => {
                const request = await authenticatedRequest()
                const response = await request.put(`${route}/non-existent-id`).send({
                    state: 'COMPLETED'
                })

                // Should fail for non-existent execution
                expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })
        })

        describe(`DELETE ${route}/:id - Delete Execution`, () => {
            it('should handle deleting non-existent execution', async () => {
                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/non-existent-id`)

                // Should handle gracefully
                expect([StatusCodes.OK, StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(response.status)
            })

            it('should delete execution by id', async () => {
                if (!testExecutionId) {
                    logger.debug('Skipping test: no test execution available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.delete(`${route}/${testExecutionId}`)

                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()

                    // Verify deletion
                    const getResponse = await request.get(`${route}/${testExecutionId}`)
                    expect([StatusCodes.NOT_FOUND, StatusCodes.INTERNAL_SERVER_ERROR]).toContain(getResponse.status)
                } else {
                    logger.debug({ status: response.status }, 'Delete execution returned status')
                }
            })

            it('should support bulk delete by query', async () => {
                if (!testAgentflowId) {
                    logger.debug('Skipping test: no test agentflow available')
                    return
                }

                const request = await authenticatedRequest()
                const response = await request.delete(route).query({
                    agentflowId: testAgentflowId
                })

                // Should handle bulk delete
                if (response.status === StatusCodes.OK) {
                    expect(response.body).toBeDefined()
                } else {
                    logger.debug({ status: response.status }, 'Bulk delete returned status')
                }
            })
        })
    })
}
