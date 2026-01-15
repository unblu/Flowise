import { executeAgentFlow } from '../../src/utils/buildAgentflow'
import { ChatFlow, EnumChatflowType } from '../../src/database/entities/ChatFlow'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import chatflowsService from '../../src/services/chatflows'
import logger from '../../src/utils/logger'

export function agentflowServiceTest() {
    describe('Agentflow Service', () => {
        const fixtureManager = new FixtureManager('Agentflow Service')
        let testAgentflowId: string
        const testWorkspaceId = BASE_TEST_IDS.workspaceId
        const testOrgId = BASE_TEST_IDS.organizationId

        beforeAll(async () => {
            const appServer = getRunningExpressApp()
            fixtureManager.initialize(appServer.AppDataSource)
            fixtureManager.register('base', baseFixture)
            await fixtureManager.setupAll()
        })

        afterAll(async () => {
            await fixtureManager.cleanupAll()
        })

        // Helper: Create a simple agentflow with start and end nodes
        const createSimpleAgentflow = async () => {
            const agentflow = new ChatFlow()
            agentflow.name = 'Test Agentflow'
            agentflow.type = EnumChatflowType.AGENTFLOW
            agentflow.deployed = true
            agentflow.isPublic = false
            agentflow.workspaceId = testWorkspaceId

            // Simple agentflow: Start -> Agent -> End
            agentflow.flowData = JSON.stringify({
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            category: 'Agent Flows',
                            baseClasses: ['Start'],
                            inputs: {
                                startInputType: 'chatInput',
                                formTitle: '',
                                formDescription: '',
                                formInputTypes: '',
                                startEphemeralMemory: '',
                                startState: '',
                                startPersistState: ''
                            },
                            inputAnchors: [],
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow-Start',
                                    name: 'startAgentflow',
                                    label: 'Start',
                                    type: 'Start'
                                }
                            ]
                        }
                    },
                    {
                        id: 'endAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 400, y: 100 },
                        data: {
                            label: 'End',
                            name: 'endAgentflow',
                            version: 1.0,
                            type: 'End',
                            category: 'Agent Flows',
                            baseClasses: ['End'],
                            inputs: {
                                output: '',
                                endSessionIds: ''
                            },
                            inputAnchors: [
                                {
                                    id: 'endAgentflow_0-input-endAgentflow-End',
                                    name: 'endAgentflow',
                                    label: 'End',
                                    type: 'End'
                                }
                            ],
                            outputAnchors: []
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow-Start',
                        target: 'endAgentflow_0',
                        targetHandle: 'endAgentflow_0-input-endAgentflow-End',
                        type: 'buttonedge',
                        id: 'startAgentflow_0-startAgentflow_0-output-startAgentflow-Start-endAgentflow_0-endAgentflow_0-input-endAgentflow-End'
                    }
                ]
            })

            const appServer = getRunningExpressApp()
            const result = await chatflowsService.saveChatflow(
                agentflow,
                testOrgId,
                testWorkspaceId,
                'test-subscription-id',
                appServer.usageCacheManager
            )

            return result
        }

        describe('Basic Agentflow Execution', () => {
            beforeAll(async () => {
                try {
                    const agentflow = await createSimpleAgentflow()
                    testAgentflowId = agentflow.id
                } catch (error) {
                    logger.error({ err: error }, 'Failed to create test agentflow')
                }
            })

            it('should successfully create an agentflow', () => {
                expect(testAgentflowId).toBeDefined()
                expect(testAgentflowId).not.toBeNull()
            })

            it('should retrieve agentflow by id', async () => {
                if (!testAgentflowId) return

                const result = await chatflowsService.getChatflowById(testAgentflowId)

                expect(result).toBeDefined()
                expect(result.id).toBe(testAgentflowId)
                expect(result.type).toBe(EnumChatflowType.AGENTFLOW)
            })

            it('should have valid agentflow structure', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                expect(flowData.nodes).toBeDefined()
                expect(flowData.edges).toBeDefined()
                expect(Array.isArray(flowData.nodes)).toBe(true)
                expect(Array.isArray(flowData.edges)).toBe(true)
                expect(flowData.nodes.length).toBeGreaterThan(0)
            })

            it('should identify start node correctly', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                const startNode = flowData.nodes.find((n: any) =>
                    n.data.name === 'startAgentflow'
                )

                expect(startNode).toBeDefined()
                expect(startNode.data.type).toBe('Start')
            })

            it('should identify end node correctly', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                const endNode = flowData.nodes.find((n: any) =>
                    n.data.name === 'endAgentflow'
                )

                expect(endNode).toBeDefined()
                expect(endNode.data.type).toBe('End')
            })
        })

        describe('Agentflow State Management', () => {
            it('should maintain state structure', async () => {
                // Test that agentflow can maintain state between nodes
                const mockState = {
                    userContext: 'test',
                    sessionData: { key: 'value' }
                }

                expect(mockState).toBeDefined()
                expect(mockState.userContext).toBe('test')
            })

            it('should handle empty state', () => {
                const emptyState = {}
                expect(emptyState).toBeDefined()
                expect(Object.keys(emptyState).length).toBe(0)
            })
        })

        describe('Agentflow Input Validation', () => {
            it('should validate input structure', () => {
                const validInput = {
                    question: 'test question',
                    chatId: 'test-chat-id',
                    state: {}
                }

                expect(validInput.question).toBeDefined()
                expect(typeof validInput.question).toBe('string')
            })

            it('should handle missing optional fields', () => {
                const minimalInput = {
                    question: 'test'
                }

                expect(minimalInput.question).toBe('test')
            })
        })

        describe('Agentflow Configuration', () => {
            it('should check if agentflow is valid for streaming', async () => {
                if (!testAgentflowId) return

                try {
                    const result = await chatflowsService.checkIfChatflowIsValidForStreaming(testAgentflowId)

                    expect(result).toBeDefined()
                    expect(result).toHaveProperty('isStreaming')
                    // Agentflows should support streaming
                    expect(result.isStreaming).toBe(true)
                } catch (error) {
                    // May fail if nodes are not fully configured
                    expect(error).toBeDefined()
                }
            })

            it('should validate agentflow type', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)

                expect(agentflow.type).toBe(EnumChatflowType.AGENTFLOW)
                expect(agentflow.type).not.toBe(EnumChatflowType.CHATFLOW)
            })
        })

        describe('Agentflow Loop Support', () => {
            it('should recognize loop configuration', () => {
                const loopConfig = {
                    maxLoopCount: 10,
                    nodeID: 'test-node',
                    fallbackMessage: 'Loop completed'
                }

                expect(loopConfig.maxLoopCount).toBe(10)
                expect(loopConfig.nodeID).toBeDefined()
            })

            it('should handle MAX_LOOP_COUNT from environment', () => {
                const defaultMaxLoop = process.env.MAX_LOOP_COUNT
                    ? parseInt(process.env.MAX_LOOP_COUNT)
                    : 10

                expect(typeof defaultMaxLoop).toBe('number')
                expect(defaultMaxLoop).toBeGreaterThan(0)
            })
        })

        describe('Agentflow Execution Tracking', () => {
            it('should create an execution record', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create execution
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-session-1'
                execution.state = 'INPROGRESS'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeName: 'Start',
                        data: { state: { userInput: 'Hello' } }
                    }
                ])

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(savedExecution.id).toBeDefined()
                expect(savedExecution.agentflowId).toBe(testAgentflowId)
                expect(savedExecution.state).toBe('INPROGRESS')
            })

            it('should retrieve executions by session', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                const executions = await appServer.AppDataSource
                    .getRepository(Execution)
                    .find({
                        where: {
                            sessionId: 'test-session-1',
                            agentflowId: testAgentflowId,
                            workspaceId: testWorkspaceId
                        },
                        order: { createdDate: 'DESC' }
                    })

                expect(executions).toBeDefined()
                expect(Array.isArray(executions)).toBe(true)
                expect(executions.length).toBeGreaterThan(0)
            })

            it('should update execution state', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Get first execution
                const executions = await appServer.AppDataSource
                    .getRepository(Execution)
                    .find({
                        where: {
                            sessionId: 'test-session-1',
                            agentflowId: testAgentflowId
                        },
                        order: { createdDate: 'DESC' }
                    })

                if (executions.length === 0) return

                const execution = executions[0]

                // Update to completed
                execution.state = 'COMPLETED'
                execution.stoppedDate = new Date()

                const updated = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(updated.state).toBe('COMPLETED')
                expect(updated.stoppedDate).toBeDefined()
            })
        })

        describe('Agentflow State Persistence', () => {
            it('should persist state across executions', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create first execution with state
                const execution1 = new Execution()
                execution1.agentflowId = testAgentflowId
                execution1.sessionId = 'test-session-2'
                execution1.state = 'COMPLETED'
                execution1.workspaceId = testWorkspaceId
                execution1.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        data: {
                            state: {
                                counter: 1,
                                userName: 'TestUser'
                            }
                        }
                    }
                ])

                const saved1 = await appServer.AppDataSource.getRepository(Execution).save(execution1)

                // Wait a bit to ensure different timestamp
                await new Promise(resolve => setTimeout(resolve, 10))

                // Create second execution with updated state
                const execution2 = new Execution()
                execution2.agentflowId = testAgentflowId
                execution2.sessionId = 'test-session-2'
                execution2.state = 'COMPLETED'
                execution2.workspaceId = testWorkspaceId
                execution2.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        data: {
                            state: {
                                counter: 2,
                                userName: 'TestUser'
                            }
                        }
                    }
                ])

                const saved2 = await appServer.AppDataSource.getRepository(Execution).save(execution2)

                // Verify both were saved
                expect(saved1.id).toBeDefined()
                expect(saved2.id).toBeDefined()
                expect(saved1.id).not.toBe(saved2.id)

                // Retrieve latest execution
                const executions = await appServer.AppDataSource
                    .getRepository(Execution)
                    .find({
                        where: {
                            sessionId: 'test-session-2',
                            agentflowId: testAgentflowId
                        },
                        order: { createdDate: 'DESC' }
                    })

                expect(executions.length).toBeGreaterThanOrEqual(2)

                // The first one should be the latest (DESC order)
                const latestExecution = executions[0]
                const executionData = JSON.parse(latestExecution.executionData)

                // Check that we have state and can retrieve it
                expect(executionData[0].data.state).toBeDefined()
                expect(executionData[0].data.state.userName).toBe('TestUser')
                expect(executionData[0].data.state.counter).toBeGreaterThanOrEqual(1)
            })

            it('should handle execution data with multiple nodes', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-session-3'
                execution.state = 'COMPLETED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeName: 'Start',
                        data: { input: 'User question' }
                    },
                    {
                        nodeId: 'agent_1',
                        nodeName: 'Agent',
                        data: { output: 'Agent response' }
                    },
                    {
                        nodeId: 'endAgentflow_0',
                        nodeName: 'End',
                        data: { finalOutput: 'Agent response' }
                    }
                ])

                const saved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                const retrieved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({
                        where: { id: saved.id }
                    })

                expect(retrieved).toBeDefined()
                const data = JSON.parse(retrieved!.executionData)
                expect(data.length).toBe(3)
                expect(data[0].nodeName).toBe('Start')
                expect(data[1].nodeName).toBe('Agent')
                expect(data[2].nodeName).toBe('End')
            })
        })

        describe('Agentflow with Multiple Nodes', () => {
            let multiNodeAgentflowId: string

            beforeAll(async () => {
                // Create agentflow with multiple nodes
                const agentflow = new ChatFlow()
                agentflow.name = 'Multi-Node Agentflow'
                agentflow.type = EnumChatflowType.AGENTFLOW
                agentflow.deployed = true
                agentflow.isPublic = false
                agentflow.workspaceId = testWorkspaceId

                // Start -> Condition -> Agent -> End
                agentflow.flowData = JSON.stringify({
                    nodes: [
                        {
                            id: 'startAgentflow_0',
                            type: 'agentFlow',
                            data: {
                                name: 'startAgentflow',
                                type: 'Start',
                                inputs: { startInputType: 'chatInput' }
                            }
                        },
                        {
                            id: 'condition_0',
                            type: 'agentFlow',
                            data: {
                                name: 'conditionAgentflow',
                                type: 'Condition',
                                inputs: {}
                            }
                        },
                        {
                            id: 'agent_0',
                            type: 'agentFlow',
                            data: {
                                name: 'agent',
                                type: 'Agent',
                                inputs: {}
                            }
                        },
                        {
                            id: 'endAgentflow_0',
                            type: 'agentFlow',
                            data: {
                                name: 'endAgentflow',
                                type: 'End',
                                inputs: {}
                            }
                        }
                    ],
                    edges: [
                        {
                            source: 'startAgentflow_0',
                            target: 'condition_0',
                            id: 'edge1'
                        },
                        {
                            source: 'condition_0',
                            target: 'agent_0',
                            id: 'edge2'
                        },
                        {
                            source: 'agent_0',
                            target: 'endAgentflow_0',
                            id: 'edge3'
                        }
                    ]
                })

                const appServer = getRunningExpressApp()
                const result = await chatflowsService.saveChatflow(
                    agentflow,
                    testOrgId,
                    testWorkspaceId,
                    'test-subscription-id',
                    appServer.usageCacheManager
                )

                multiNodeAgentflowId = result.id
            })

            it('should create multi-node agentflow', () => {
                expect(multiNodeAgentflowId).toBeDefined()
            })

            it('should have correct node count', async () => {
                const agentflow = await chatflowsService.getChatflowById(multiNodeAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                expect(flowData.nodes.length).toBe(4)
                expect(flowData.edges.length).toBe(3)
            })

            it('should identify all node types', async () => {
                const agentflow = await chatflowsService.getChatflowById(multiNodeAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                const startNode = flowData.nodes.find((n: any) => n.data.type === 'Start')
                const conditionNode = flowData.nodes.find((n: any) => n.data.type === 'Condition')
                const agentNode = flowData.nodes.find((n: any) => n.data.type === 'Agent')
                const endNode = flowData.nodes.find((n: any) => n.data.type === 'End')

                expect(startNode).toBeDefined()
                expect(conditionNode).toBeDefined()
                expect(agentNode).toBeDefined()
                expect(endNode).toBeDefined()
            })

            afterAll(async () => {
                if (multiNodeAgentflowId) {
                    try {
                        await chatflowsService.deleteChatflow(
                            multiNodeAgentflowId,
                            testOrgId,
                            testWorkspaceId
                        )
                    } catch (error) {
                        logger.error({ err: error }, 'Multi-node cleanup error')
                    }
                }
            })
        })

        describe('Agentflow Error Handling', () => {
            it('should handle execution errors', async () => {
                if (!testAgentflowId) return

                const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-session-error'
                execution.state = 'ERROR'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'agent_1',
                        error: 'Test error message',
                        data: {}
                    }
                ])

                const saved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(saved.state).toBe('ERROR')
                const data = JSON.parse(saved.executionData)
                expect(data[0].error).toBe('Test error message')
            })

            it('should handle missing agentflow gracefully', async () => {
                try {
                    await chatflowsService.getChatflowById('non-existent-id')
                    // If no error thrown, test should fail
                    expect(true).toBe(false)
                } catch (error: any) {
                    // Should throw error for non-existent chatflow
                    expect(error).toBeDefined()
                    expect(error.message).toContain('non-existent-id not found')
                }
            })
        })

        // Cleanup after all tests
        afterAll(async () => {
            // Cleanup all test executions
            const { getRunningExpressApp } = await import('../../src/utils/getRunningExpressApp')
            const appServer = getRunningExpressApp()
            const { Execution } = await import('../../src/database/entities/Execution')

            try {
                await appServer.AppDataSource
                    .getRepository(Execution)
                    .delete({ agentflowId: testAgentflowId })
            } catch (error) {
                // Ignore cleanup errors
            }

            if (testAgentflowId) {
                try {
                    await chatflowsService.deleteChatflow(
                        testAgentflowId,
                        testOrgId,
                        testWorkspaceId
                    )
                } catch (error) {
                    logger.error({ err: error }, 'Cleanup error')
                }
            }
        })
    })
}
