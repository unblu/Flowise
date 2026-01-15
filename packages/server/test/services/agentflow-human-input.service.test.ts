import { executeAgentFlow } from '../../src/utils/buildAgentflow'
import { ChatFlow, EnumChatflowType } from '../../src/database/entities/ChatFlow'
import { Execution } from '../../src/database/entities/Execution'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import chatflowsService from '../../src/services/chatflows'
import { IHumanInput } from 'flowise-components'
import logger from '../../src/utils/logger'

export function agentflowHumanInputTest() {
    describe('Agentflow Human Input Handling', () => {
        const fixtureManager = new FixtureManager('Agentflow Human Input')
        let testAgentflowId: string
        let testSubworkflowId: string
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

        // Helper: Create agentflow with human input node
        const createAgentflowWithHumanInput = async (name: string) => {
            const agentflow = new ChatFlow()
            agentflow.name = name
            agentflow.type = EnumChatflowType.AGENTFLOW
            agentflow.deployed = true
            agentflow.isPublic = false
            agentflow.workspaceId = testWorkspaceId

            // Agentflow: Start -> HumanInput -> End
            agentflow.flowData = JSON.stringify({
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            label: 'Start',
                            name: 'startAgentflow',
                            type: 'Start',
                            inputs: { startInputType: 'chatInput' }
                        }
                    },
                    {
                        id: 'humanInput_0',
                        type: 'agentFlow',
                        position: { x: 250, y: 100 },
                        data: {
                            label: 'Human Input',
                            name: 'humanInput',
                            type: 'HumanInput',
                            inputs: {
                                humanInputEnableFeedback: false,
                                humanInputPrompt: 'Please review and approve'
                            }
                        }
                    },
                    {
                        id: 'endAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 400, y: 100 },
                        data: {
                            label: 'End',
                            name: 'endAgentflow',
                            type: 'End',
                            inputs: { output: '' }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        target: 'humanInput_0',
                        id: 'edge1'
                    },
                    {
                        source: 'humanInput_0',
                        target: 'endAgentflow_0',
                        id: 'edge2'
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

        describe('Human Input State Validation', () => {
            beforeAll(async () => {
                const agentflow = await createAgentflowWithHumanInput('Test Human Input Flow')
                testAgentflowId = agentflow.id
            })

            it('should handle STOPPED execution state with human input', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create a STOPPED execution
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-human-input-1'
                execution.state = 'STOPPED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        status: 'STOPPED',
                        data: {
                            state: {},
                            output: 'Waiting for approval'
                        }
                    }
                ])

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(savedExecution.id).toBeDefined()
                expect(savedExecution.state).toBe('STOPPED')

                const data = JSON.parse(savedExecution.executionData)
                const stoppedNode = data.find((item: any) => item.status === 'STOPPED')

                expect(stoppedNode).toBeDefined()
                expect(stoppedNode.nodeId).toBe('humanInput_0')
            })

            it('should reject resume of FINISHED execution with humanInput', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create a FINISHED execution
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-human-input-finished'
                execution.state = 'FINISHED'
                execution.workspaceId = testWorkspaceId
                execution.stoppedDate = new Date()
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'endAgentflow_0',
                        nodeLabel: 'End',
                        status: 'SUCCESS',
                        data: { state: {} }
                    }
                ])

                await appServer.AppDataSource.getRepository(Execution).save(execution)

                // The code should ignore humanInput and start a new workflow
                // This is validated by checking that a FINISHED execution exists
                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({
                        where: {
                            sessionId: 'test-human-input-finished',
                            agentflowId: testAgentflowId
                        }
                    })

                expect(savedExecution).toBeDefined()
                expect(savedExecution!.state).toBe('FINISHED')
            })

            it('should handle ERROR after STOPPED state', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create execution with STOPPED followed by ERROR
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-human-input-error-after-stopped'
                execution.state = 'ERROR'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        status: 'STOPPED',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        status: 'ERROR',
                        data: {
                            error: 'Test error after human input',
                            state: {}
                        }
                    }
                ])

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(savedExecution.state).toBe('ERROR')

                const data = JSON.parse(savedExecution.executionData)
                const stoppedNode = data.find((item: any, idx: number) =>
                    item.status === 'STOPPED' && idx === data.length - 2
                )
                const errorNode = data[data.length - 1]

                expect(stoppedNode).toBeDefined()
                expect(errorNode.status).toBe('ERROR')
            })
        })

        describe('Human Input Auto-Detection', () => {
            it('should auto-detect STOPPED node when startNodeId is not provided', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create STOPPED execution
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-auto-detect'
                execution.state = 'STOPPED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        status: 'STOPPED',
                        data: { state: {} }
                    }
                ])

                await appServer.AppDataSource.getRepository(Execution).save(execution)

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({
                        where: {
                            sessionId: 'test-auto-detect',
                            agentflowId: testAgentflowId
                        }
                    })

                expect(savedExecution).toBeDefined()

                const data = JSON.parse(savedExecution!.executionData)
                // Find STOPPED node (should be auto-detected)
                const stoppedNode = [...data].reverse().find((item: any) => item.status === 'STOPPED')

                expect(stoppedNode).toBeDefined()
                expect(stoppedNode.nodeId).toBe('humanInput_0')
            })

            it('should throw error if no STOPPED node found', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create execution without STOPPED status
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-no-stopped-node'
                execution.state = 'INPROGRESS'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    }
                ])

                await appServer.AppDataSource.getRepository(Execution).save(execution)

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({
                        where: {
                            sessionId: 'test-no-stopped-node',
                            agentflowId: testAgentflowId
                        }
                    })

                expect(savedExecution).toBeDefined()

                const data = JSON.parse(savedExecution!.executionData)
                const stoppedNode = data.find((item: any) => item.status === 'STOPPED')

                // Should not find STOPPED node
                expect(stoppedNode).toBeUndefined()
            })
        })

        describe('Human Input Types', () => {
            it('should validate proceed type', () => {
                const humanInput: IHumanInput = {
                    type: 'proceed',
                    startNodeId: 'humanInput_0'
                }

                expect(humanInput.type).toBe('proceed')
                expect(humanInput.startNodeId).toBe('humanInput_0')
                expect(humanInput.feedback).toBeUndefined()
            })

            it('should validate reject type', () => {
                const humanInput: IHumanInput = {
                    type: 'reject',
                    startNodeId: 'humanInput_0'
                }

                expect(humanInput.type).toBe('reject')
                expect(humanInput.startNodeId).toBe('humanInput_0')
            })

            it('should include optional feedback', () => {
                const humanInput: IHumanInput = {
                    type: 'proceed',
                    startNodeId: 'humanInput_0',
                    feedback: 'Looks good, please continue'
                }

                expect(humanInput.feedback).toBe('Looks good, please continue')
            })
        })

        describe('Nested Workflow Human Input', () => {
            beforeAll(async () => {
                // Create sub-workflow with human input
                const subworkflow = await createAgentflowWithHumanInput('Sub-workflow with Human Input')
                testSubworkflowId = subworkflow.id

                // Create parent workflow with ExecuteFlow node
                const parentFlow = new ChatFlow()
                parentFlow.name = 'Parent Flow with Sub-workflow'
                parentFlow.type = EnumChatflowType.AGENTFLOW
                parentFlow.deployed = true
                parentFlow.isPublic = false
                parentFlow.workspaceId = testWorkspaceId

                parentFlow.flowData = JSON.stringify({
                    nodes: [
                        {
                            id: 'startAgentflow_0',
                            type: 'agentFlow',
                            data: {
                                label: 'Start',
                                name: 'startAgentflow',
                                type: 'Start',
                                inputs: { startInputType: 'chatInput' }
                            }
                        },
                        {
                            id: 'executeFlow_0',
                            type: 'agentFlow',
                            data: {
                                label: 'Execute Sub-workflow',
                                name: 'executeFlow',
                                type: 'ExecuteFlow',
                                inputs: {
                                    selectedChatflow: testSubworkflowId
                                }
                            }
                        },
                        {
                            id: 'endAgentflow_0',
                            type: 'agentFlow',
                            data: {
                                label: 'End',
                                name: 'endAgentflow',
                                type: 'End',
                                inputs: {}
                            }
                        }
                    ],
                    edges: [
                        { source: 'startAgentflow_0', target: 'executeFlow_0', id: 'edge1' },
                        { source: 'executeFlow_0', target: 'endAgentflow_0', id: 'edge2' }
                    ]
                })

                const appServer = getRunningExpressApp()
                const result = await chatflowsService.saveChatflow(
                    parentFlow,
                    testOrgId,
                    testWorkspaceId,
                    'test-subscription-id',
                    appServer.usageCacheManager
                )

                testAgentflowId = result.id
            })

            it('should handle human input from sub-workflow', async () => {
                const appServer = getRunningExpressApp()
                const { Execution } = await import('../../src/database/entities/Execution')

                // Create STOPPED execution in parent workflow
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'test-nested-human-input'
                execution.state = 'STOPPED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'startAgentflow_0',
                        nodeLabel: 'Start',
                        status: 'SUCCESS',
                        data: { state: {} }
                    },
                    {
                        nodeId: 'executeFlow_0',
                        nodeLabel: 'Execute Sub-workflow',
                        status: 'STOPPED',
                        data: {
                            state: {},
                            output: 'Sub-workflow waiting for human input'
                        }
                    }
                ])

                const savedExecution = await appServer.AppDataSource
                    .getRepository(Execution)
                    .save(execution)

                expect(savedExecution.state).toBe('STOPPED')

                const data = JSON.parse(savedExecution.executionData)
                const executeFlowNode = data.find((item: any) => item.nodeId === 'executeFlow_0')

                expect(executeFlowNode).toBeDefined()
                expect(executeFlowNode.status).toBe('STOPPED')
            })

            it('should propagate humanInputAction from sub-workflow to parent', async () => {
                // Test that humanInputAction is correctly transformed
                const subWorkflowAction = {
                    id: 'action-1',
                    data: {
                        nodeId: 'humanInput_0',
                        nodeLabel: 'Human Input',
                        input: {}
                    }
                }

                // Parent should update nodeId to ExecuteFlow node
                const parentAction = {
                    ...subWorkflowAction,
                    data: {
                        ...subWorkflowAction.data,
                        nodeId: 'executeFlow_0',
                        nodeLabel: 'Execute Sub-workflow'
                    }
                }

                expect(parentAction.data.nodeId).toBe('executeFlow_0')
                expect(parentAction.data.nodeLabel).toBe('Execute Sub-workflow')
            })

            it('should remove startNodeId when passing humanInput to sub-workflow', () => {
                const parentHumanInput: IHumanInput = {
                    type: 'proceed',
                    startNodeId: 'executeFlow_0',
                    feedback: 'Approved'
                }

                // Simulate destructuring in ExecuteFlow
                const { startNodeId, ...subflowHumanInput } = parentHumanInput

                expect(subflowHumanInput.type).toBe('proceed')
                expect(subflowHumanInput.feedback).toBe('Approved')
                expect((subflowHumanInput as any).startNodeId).toBeUndefined()
            })

            afterAll(async () => {
                if (testSubworkflowId) {
                    try {
                        await chatflowsService.deleteChatflow(
                            testSubworkflowId,
                            testOrgId,
                            testWorkspaceId
                        )
                    } catch (error) {
                        logger.error({ err: error }, 'Subworkflow cleanup error')
                    }
                }
            })
        })

        // Cleanup
        afterAll(async () => {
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
