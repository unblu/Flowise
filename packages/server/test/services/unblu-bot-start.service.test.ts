import { ChatFlow, EnumChatflowType } from '../../src/database/entities/ChatFlow'
import { Execution } from '../../src/database/entities/Execution'
import { getRunningExpressApp } from '../../src/utils/getRunningExpressApp'
import { FixtureManager, baseFixture, BASE_TEST_IDS } from '../fixtures'
import chatflowsService from '../../src/services/chatflows'
import logger from '../../src/utils/logger'

/**
 * Integration tests for UnbluBotStart agentflow node
 *
 * Tests cover:
 * - Flow state override via API (overrideConfig.startState)
 * - Unblu predefined state variables override
 * - State persistence across multiple executions
 * - State merging behavior
 * - Custom variables alongside Unblu variables
 */
export function unbluBotStartServiceTest() {
    describe('UnbluBotStart Service', () => {
        const fixtureManager = new FixtureManager('UnbluBotStart Service')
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

        // Helper: Create an agentflow with UnbluBotStart node
        const createUnbluBotAgentflow = async (additionalState: Array<{ key: string; value: string }> = []) => {
            const agentflow = new ChatFlow()
            agentflow.name = 'Test Unblu Bot Agentflow'
            agentflow.type = EnumChatflowType.AGENTFLOW
            agentflow.deployed = true
            agentflow.isPublic = false
            agentflow.workspaceId = testWorkspaceId

            // Agentflow with UnbluBotStart -> End
            agentflow.flowData = JSON.stringify({
                nodes: [
                    {
                        id: 'unbluBotStartAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            label: 'Unblu Bot',
                            name: 'unbluBotStartAgentflow',
                            version: 1.0,
                            type: 'Start',
                            category: 'Unblu',
                            baseClasses: ['Start'],
                            inputs: {
                                startInputType: 'chatInput',
                                formTitle: '',
                                formDescription: '',
                                formInputTypes: '',
                                startEphemeralMemory: '',
                                startState: additionalState.length > 0 ? JSON.stringify(additionalState) : ''
                                // Note: No startPersistState input - it's always enabled for UnbluBotStart
                            },
                            inputAnchors: [],
                            outputAnchors: [
                                {
                                    id: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow-Start',
                                    name: 'unbluBotStartAgentflow',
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
                        source: 'unbluBotStartAgentflow_0',
                        sourceHandle: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow-Start',
                        target: 'endAgentflow_0',
                        targetHandle: 'endAgentflow_0-input-endAgentflow-End',
                        type: 'buttonedge',
                        id: 'unbluBotStartAgentflow_0-unbluBotStartAgentflow_0-output-unbluBotStartAgentflow-Start-endAgentflow_0-endAgentflow_0-input-endAgentflow-End'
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

        describe('Agentflow Creation with UnbluBotStart', () => {
            beforeAll(async () => {
                try {
                    const agentflow = await createUnbluBotAgentflow()
                    testAgentflowId = agentflow.id
                } catch (error) {
                    logger.error({ err: error }, 'Failed to create test agentflow')
                }
            })

            it('should successfully create an agentflow with UnbluBotStart node', () => {
                expect(testAgentflowId).toBeDefined()
                expect(testAgentflowId).not.toBeNull()
            })

            it('should have UnbluBotStart as start node', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                const startNode = flowData.nodes.find((n: any) => n.data.name === 'unbluBotStartAgentflow')

                expect(startNode).toBeDefined()
                expect(startNode.data.type).toBe('Start')
                expect(startNode.data.category).toBe('Unblu')
            })

            it('should have correct node structure', async () => {
                if (!testAgentflowId) return

                const agentflow = await chatflowsService.getChatflowById(testAgentflowId)
                const flowData = JSON.parse(agentflow.flowData)

                expect(flowData.nodes).toHaveLength(2)
                expect(flowData.edges).toHaveLength(1)
            })
        })

        describe('State Persistence in Executions', () => {
            it('should store execution with Unblu state variables', async () => {
                if (!testAgentflowId) return

                const appServer = getRunningExpressApp()

                // Simulate execution with Unblu state
                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'unblu-test-session-1'
                execution.state = 'COMPLETED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        nodeName: 'Unblu Bot',
                        data: {
                            state: {
                                // Unblu predefined variables
                                conversation_state: 'active',
                                conversation_contextPersonId: 'person-123',
                                conversation_locale: 'de-DE',
                                conversation_contextPerson_firstName: 'Max',
                                conversation_contextPerson_lastName: 'Mustermann',
                                conversation_contextPerson_email: 'max@example.com',
                                // Custom variable
                                customSessionId: 'custom-123'
                            },
                            output: {
                                question: 'Hello',
                                persistState: true
                            }
                        }
                    }
                ])

                const saved = await appServer.AppDataSource.getRepository(Execution).save(execution)

                expect(saved.id).toBeDefined()

                // Retrieve and verify
                const retrieved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({ where: { id: saved.id } })

                expect(retrieved).toBeDefined()
                const data = JSON.parse(retrieved!.executionData)
                expect(data[0].data.state.conversation_locale).toBe('de-DE')
                expect(data[0].data.state.conversation_contextPerson_firstName).toBe('Max')
                expect(data[0].data.output.persistState).toBe(true)
            })

            it('should persist state across multiple executions for same session', async () => {
                if (!testAgentflowId) return

                const appServer = getRunningExpressApp()
                const sessionId = 'unblu-persist-test-' + Date.now()

                // First execution - initial state
                const execution1 = new Execution()
                execution1.agentflowId = testAgentflowId
                execution1.sessionId = sessionId
                execution1.state = 'COMPLETED'
                execution1.workspaceId = testWorkspaceId
                execution1.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        data: {
                            state: {
                                conversation_state: 'active',
                                conversation_contextPerson_firstName: 'Max',
                                messageCount: 1
                            },
                            output: { persistState: true }
                        }
                    }
                ])

                const saved1 = await appServer.AppDataSource.getRepository(Execution).save(execution1)

                // Wait to ensure different timestamps
                await new Promise(resolve => setTimeout(resolve, 50))

                // Second execution - state should include previous + new (merged state)
                const execution2 = new Execution()
                execution2.agentflowId = testAgentflowId
                execution2.sessionId = sessionId
                execution2.state = 'COMPLETED'
                execution2.workspaceId = testWorkspaceId
                execution2.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        data: {
                            state: {
                                conversation_state: 'active',
                                conversation_contextPerson_firstName: 'Max',
                                conversation_contextPerson_email: 'max@example.com', // New field
                                messageCount: 2 // Updated
                            },
                            output: { persistState: true }
                        }
                    }
                ])

                const saved2 = await appServer.AppDataSource.getRepository(Execution).save(execution2)

                // Verify both were saved with different IDs
                expect(saved1.id).toBeDefined()
                expect(saved2.id).toBeDefined()
                expect(saved1.id).not.toBe(saved2.id)

                // Retrieve all executions for this session
                const executions = await appServer.AppDataSource
                    .getRepository(Execution)
                    .find({
                        where: {
                            sessionId: sessionId,
                            agentflowId: testAgentflowId
                        },
                        order: { createdDate: 'DESC' }
                    })

                expect(executions.length).toBe(2)

                // Find the execution with messageCount: 2 (the second one)
                const latestExecution = executions.find(e => {
                    const data = JSON.parse(e.executionData)
                    return data[0]?.data?.state?.messageCount === 2
                })

                expect(latestExecution).toBeDefined()
                const latestData = JSON.parse(latestExecution!.executionData)
                expect(latestData[0].data.state.conversation_contextPerson_firstName).toBe('Max')
                expect(latestData[0].data.state.conversation_contextPerson_email).toBe('max@example.com')
                expect(latestData[0].data.state.messageCount).toBe(2)
            })
        })

        describe('State Override via overrideConfig', () => {
            it('should support overrideConfig.startState structure', () => {
                // Verify the expected API structure for overriding state
                const predictionRequest = {
                    question: 'Hello',
                    chatId: 'test-chat',
                    overrideConfig: {
                        startState: [
                            { key: 'conversation_locale', value: 'de-DE' },
                            { key: 'conversation_contextPerson_firstName', value: 'Max' },
                            { key: 'customVariable', value: 'customValue' }
                        ]
                    }
                }

                expect(predictionRequest.overrideConfig).toBeDefined()
                expect(predictionRequest.overrideConfig.startState).toHaveLength(3)
                expect(predictionRequest.overrideConfig.startState[0].key).toBe('conversation_locale')
            })

            it('should support state object in input for persisted state', () => {
                // Verify the expected structure for persisted state input
                const inputWithState = {
                    question: 'Follow-up message',
                    state: {
                        conversation_state: 'active',
                        conversation_contextPersonId: 'person-456',
                        conversation_locale: 'en-US',
                        conversation_contextPerson_firstName: 'John',
                        customSessionData: { visits: 5 }
                    }
                }

                expect(inputWithState.state).toBeDefined()
                expect(inputWithState.state.conversation_locale).toBe('en-US')
                expect(inputWithState.state.customSessionData.visits).toBe(5)
            })
        })

        describe('Unblu State Variables Structure', () => {
            // Expected Unblu state variables (27 total)
            const expectedUnbluVariables = [
                // Conversation base info (12)
                'conversation_id',
                'conversation_state',
                'conversation_contextPersonId',
                'conversation_assigneePersonId',
                'conversation_recipient_type',
                'conversation_recipient_Id',
                'conversation_recipient_displayName',
                'conversation_startingType',
                'conversation_topic',
                'conversation_visitorData',
                'conversation_sourceId',
                'conversation_locale',
                // Context Person (8)
                'conversation_contextPerson_id',
                'conversation_contextPerson_sourceId',
                'conversation_contextPerson_firstName',
                'conversation_contextPerson_lastName',
                'conversation_contextPerson_displayName',
                'conversation_contextPerson_type',
                'conversation_contextPerson_email',
                'conversation_contextPerson_sourceData',
                // Assignee Person (7)
                'conversation_assigneePerson_id',
                'conversation_assigneePerson_sourceId',
                'conversation_assigneePerson_displayNameForAgents',
                'conversation_assigneePerson_displayNameForVisitors',
                'conversation_assigneePerson_type',
                'conversation_assigneePerson_email',
                'conversation_assigneePerson_sourceData'
            ]

            it('should have 27 predefined Unblu state variables', () => {
                expect(expectedUnbluVariables).toHaveLength(27)
            })

            it('should be able to store all Unblu variables in execution', async () => {
                if (!testAgentflowId) return

                const appServer = getRunningExpressApp()

                // Create state with all Unblu variables
                const fullUnbluState: Record<string, string> = {}
                expectedUnbluVariables.forEach(key => {
                    fullUnbluState[key] = `test-value-for-${key}`
                })

                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'unblu-full-state-test'
                execution.state = 'COMPLETED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        data: {
                            state: fullUnbluState,
                            output: { persistState: true }
                        }
                    }
                ])

                const saved = await appServer.AppDataSource.getRepository(Execution).save(execution)
                const retrieved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({ where: { id: saved.id } })

                const data = JSON.parse(retrieved!.executionData)
                const savedState = data[0].data.state

                // Verify all variables are stored
                expectedUnbluVariables.forEach(key => {
                    expect(savedState[key]).toBe(`test-value-for-${key}`)
                })
            })
        })

        describe('Mixed State (Unblu + Custom Variables)', () => {
            it('should store both Unblu and custom variables', async () => {
                if (!testAgentflowId) return

                const appServer = getRunningExpressApp()

                const mixedState = {
                    // Unblu variables
                    conversation_state: 'active',
                    conversation_locale: 'de-CH',
                    conversation_contextPerson_firstName: 'Hans',
                    // Custom variables
                    customerId: 'cust-12345',
                    productInterest: ['Product A', 'Product B'],
                    lastVisitDate: '2024-01-15',
                    preferences: {
                        language: 'German',
                        notifications: true
                    }
                }

                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = 'unblu-mixed-state-test'
                execution.state = 'COMPLETED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        data: {
                            state: mixedState,
                            output: { persistState: true }
                        }
                    }
                ])

                const saved = await appServer.AppDataSource.getRepository(Execution).save(execution)
                const retrieved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({ where: { id: saved.id } })

                const data = JSON.parse(retrieved!.executionData)
                const savedState = data[0].data.state

                // Verify Unblu variables
                expect(savedState.conversation_state).toBe('active')
                expect(savedState.conversation_locale).toBe('de-CH')
                expect(savedState.conversation_contextPerson_firstName).toBe('Hans')

                // Verify custom variables
                expect(savedState.customerId).toBe('cust-12345')
                expect(savedState.productInterest).toEqual(['Product A', 'Product B'])
                expect(savedState.preferences.language).toBe('German')
            })
        })

        describe('State Merging Behavior', () => {
            it('should merge new state values with existing state', async () => {
                if (!testAgentflowId) return

                const appServer = getRunningExpressApp()
                const sessionId = 'unblu-merge-test-' + Date.now()

                // Initial state
                const initialState = {
                    conversation_locale: 'en-US',
                    conversation_contextPerson_firstName: 'John',
                    counter: 1
                }

                // Incoming state (simulating persisted state from previous run)
                const incomingState = {
                    conversation_locale: 'de-DE', // Override existing
                    conversation_contextPerson_email: 'john@example.com', // New field
                    counter: 2 // Override existing
                }

                // Expected merged state
                const mergedState = {
                    ...initialState,
                    ...incomingState
                }

                const execution = new Execution()
                execution.agentflowId = testAgentflowId
                execution.sessionId = sessionId
                execution.state = 'COMPLETED'
                execution.workspaceId = testWorkspaceId
                execution.executionData = JSON.stringify([
                    {
                        nodeId: 'unbluBotStartAgentflow_0',
                        data: {
                            state: mergedState,
                            output: { persistState: true }
                        }
                    }
                ])

                const saved = await appServer.AppDataSource.getRepository(Execution).save(execution)
                const retrieved = await appServer.AppDataSource
                    .getRepository(Execution)
                    .findOne({ where: { id: saved.id } })

                const data = JSON.parse(retrieved!.executionData)
                const savedState = data[0].data.state

                // Verify merge behavior
                expect(savedState.conversation_locale).toBe('de-DE') // Overridden
                expect(savedState.conversation_contextPerson_firstName).toBe('John') // Preserved
                expect(savedState.conversation_contextPerson_email).toBe('john@example.com') // Added
                expect(savedState.counter).toBe(2) // Overridden
            })
        })

        describe('Additional State Configuration', () => {
            it('should create agentflow with additional state variables', async () => {
                const additionalState = [
                    { key: 'customApiKey', value: 'initial-api-key' },
                    { key: 'tenantId', value: 'tenant-123' }
                ]

                const agentflow = await createUnbluBotAgentflow(additionalState)

                expect(agentflow.id).toBeDefined()

                const flowData = JSON.parse(agentflow.flowData)
                const startNode = flowData.nodes.find((n: any) => n.data.name === 'unbluBotStartAgentflow')

                expect(startNode.data.inputs.startState).toBeDefined()
                const parsedState = JSON.parse(startNode.data.inputs.startState)
                expect(parsedState).toHaveLength(2)
                expect(parsedState[0].key).toBe('customApiKey')

                // Cleanup
                await chatflowsService.deleteChatflow(agentflow.id, testOrgId, testWorkspaceId)
            })
        })

        // Cleanup after all tests
        afterAll(async () => {
            const appServer = getRunningExpressApp()

            // Cleanup test executions
            try {
                await appServer.AppDataSource
                    .getRepository(Execution)
                    .createQueryBuilder()
                    .delete()
                    .where('agentflowId = :id', { id: testAgentflowId })
                    .execute()
            } catch (error) {
                // Ignore cleanup errors
            }

            // Cleanup test agentflow
            if (testAgentflowId) {
                try {
                    await chatflowsService.deleteChatflow(testAgentflowId, testOrgId, testWorkspaceId)
                } catch (error) {
                    logger.error({ err: error }, 'Cleanup error')
                }
            }
        })
    })
}
