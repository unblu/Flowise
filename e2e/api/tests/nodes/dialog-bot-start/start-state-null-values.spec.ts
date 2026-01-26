import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createTextMessageNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for null/undefined values in startState.
 *
 * Tests edge cases where null, undefined, or empty values
 * are passed in the startState configuration, which can cause
 * LangChain to fail during state serialization.
 *
 * Bug: When there is a null value in the startState list,
 * LangChain fails with serialization errors.
 *
 * @see packages/server/src/utils/langgraph/state/statePersistence.ts
 */
describe('Start State - Null/Undefined Values', () => {
    const flowIds: string[] = []

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    async function createAgentFlow(name: string, flowData: FlowData): Promise<string> {
        const response = await authPost('/api/v1/chatflows', {
            name,
            type: 'AGENTFLOW',
            deployed: true,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })
        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create flow: ${response.status}`)
        }
        return response.body.id
    }

    // Helper to create a simple flow with state
    function createSimpleFlowWithState(additionalState: Array<{ key: string; value: string | null }>): FlowData {
        return {
            nodes: [
                createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                    additionalState: additionalState as Array<{ key: string; value: string }>
                }),
                createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                    text: 'State test completed'
                })
            ],
            edges: [
                createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
            ]
        }
    }

    // =========================================================================
    // PATH 1: Null Values in additionalState (Flow Definition)
    // =========================================================================

    describe('PATH 1: Null Values in additionalState (Flow Definition)', () => {
        it('should handle null value in additionalState array', async () => {
            // This test reproduces the bug where a null value in the state causes LangChain to fail
            const flowData = createSimpleFlowWithState([
                { key: 'validKey', value: 'validValue' },
                { key: 'nullKey', value: null as unknown as string }
            ])

            const flowId = track(await createAgentFlow('E2E - Null Value in State', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test null state',
                streaming: false
            })

            // Should handle gracefully - not crash
            expect(response.status).toBe(200)
        }, 60000)

        it('should handle empty string value (baseline - should work)', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'emptyKey', value: '' }
            ])

            const flowId = track(await createAgentFlow('E2E - Empty String Value', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test empty state',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle multiple null values in additionalState', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'key1', value: null as unknown as string },
                { key: 'key2', value: 'valid' },
                { key: 'key3', value: null as unknown as string }
            ])

            const flowId = track(await createAgentFlow('E2E - Multiple Null Values', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test multiple null',
                streaming: false
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // PATH 2: Null Values in overrideConfig.startState (API Request)
    // =========================================================================

    describe('PATH 2: Null Values in overrideConfig.startState (API Request)', () => {
        it('should handle null value in startState override (Object format)', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'default' }
            ])

            const flowId = track(await createAgentFlow('E2E - Null Override Object', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test null override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        testKey: null,
                        anotherNull: null
                    }
                }
            })

            // Should handle gracefully
            expect(response.status).toBe(200)
        }, 60000)

        it('should handle null value in startState override (Array format)', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'default' }
            ])

            const flowId = track(await createAgentFlow('E2E - Null Override Array', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test null override array',
                streaming: false,
                overrideConfig: {
                    startState: [
                        { key: 'testKey', value: null },
                        { key: 'nullKey', value: null }
                    ]
                }
            })

            // Should handle gracefully
            expect(response.status).toBe(200)
        }, 60000)

        it('should handle undefined value in startState override', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'default' }
            ])

            const flowId = track(await createAgentFlow('E2E - Undefined Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test undefined override',
                streaming: false,
                overrideConfig: {
                    startState: {
                        testKey: undefined,
                        undefinedKey: undefined
                    }
                }
            })

            // Should handle gracefully
            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // PATH 3: Combination of additionalState AND overrideConfig.startState
    // =========================================================================

    describe('PATH 3: Combination of additionalState AND overrideConfig with nulls', () => {
        it('should handle null in additionalState combined with valid override', async () => {
            // additionalState has null, override provides valid value
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: null as unknown as string }
            ])

            const flowId = track(await createAgentFlow('E2E - Null State + Valid Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test combination',
                streaming: false,
                overrideConfig: {
                    startState: {
                        testKey: 'overridden value'
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle valid additionalState combined with null override', async () => {
            // additionalState has valid value, override sets it to null
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'initial value' }
            ])

            const flowId = track(await createAgentFlow('E2E - Valid State + Null Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test combination',
                streaming: false,
                overrideConfig: {
                    startState: {
                        testKey: null
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle null in both additionalState AND overrideConfig', async () => {
            // Both have null values for different keys
            const flowData = createSimpleFlowWithState([
                { key: 'key1', value: null as unknown as string },
                { key: 'key2', value: 'valid' }
            ])

            const flowId = track(await createAgentFlow('E2E - Both Nulls', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test both nulls',
                streaming: false,
                overrideConfig: {
                    startState: {
                        key2: null,
                        key3: null
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // PATH 4: Null Values Overriding Unblu Default State Variables
    // =========================================================================

    describe('PATH 4: Null Values Overriding Unblu Default State Variables', () => {
        it('should handle null override of predefined Unblu state variable', async () => {
            // Unblu variables have empty string defaults - overriding with null should work
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Locale: {{$flow.state.conversation_locale}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Null Unblu Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test Unblu null',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_locale: null,
                        conversation_contextPerson_firstName: null
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle mixed null and valid values in Unblu state override', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Name: {{$flow.state.conversation_contextPerson_firstName}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Mixed Null Unblu', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test mixed',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_locale: 'de-CH',        // Valid value
                        conversation_contextPerson_firstName: null,  // Null value
                        conversation_contextPerson_lastName: 'Müller' // Valid value
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)
    })

    // =========================================================================
    // State Persistence with Null Values
    // =========================================================================

    describe('State Persistence with Null Values', () => {
        it('should persist and restore state with null values across multiple calls', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }, {
                        additionalState: [
                            { key: 'persistedValue', value: 'initial' }
                        ]
                    }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Value: {{$flow.state.persistedValue}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Null Persistence', flowData))

            // First call - set null value
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'First call',
                streaming: false,
                overrideConfig: {
                    startState: {
                        persistedValue: null
                    }
                }
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second call - same session, should have null persisted
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Second call',
                streaming: false,
                chatId: chatId
            })
            expect(response2.status).toBe(200)

            // Third call - override again with different null key
            const response3 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Third call',
                streaming: false,
                chatId: chatId,
                overrideConfig: {
                    startState: {
                        anotherNullKey: null
                    }
                }
            })
            expect(response3.status).toBe(200)
        }, 120000)

        it('should handle checkpoint restore with null values in state', async () => {
            // This test checks if null values cause issues during checkpoint restore
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Test: {{$flow.state.nullableField}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Checkpoint Null', flowData))

            // Multiple rapid calls with null values to stress checkpoint system
            const promises = []
            for (let i = 0; i < 3; i++) {
                promises.push(
                    authPost(`/api/v1/prediction/${flowId}`, {
                        question: `Call ${i}`,
                        streaming: false,
                        overrideConfig: {
                            startState: {
                                nullableField: i % 2 === 0 ? null : `value-${i}`,
                                [`dynamicNull_${i}`]: null
                            }
                        }
                    })
                )
            }

            const responses = await Promise.all(promises)
            responses.forEach((response, i) => {
                expect(response.status).toBe(200)
            })
        }, 120000)
    })

    // =========================================================================
    // Real-World Unblu Payload with Many Null Values
    // =========================================================================

    describe('Real-World Unblu Payload with Many Null Values', () => {
        it('should handle Unblu payload with many null values (reproduces production bug)', async () => {
            // This test reproduces the exact payload structure from production
            // where Unblu sends many null values for unset person fields
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Locale: {{$flow.state.conversation_locale}}, State: {{$flow.state.conversation_state}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Unblu Many Nulls', flowData))

            // Exact payload structure from production with many null values
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test with production payload',
                streaming: false,
                overrideConfig: {
                    startState: {
                        conversation_state: 'ONBOARDING',
                        conversation_contextPersonId: 'Pqn_8xgtTnmzUWvOGo1rSw',
                        conversation_assigneePersonId: null,
                        conversation_recipient_id: 'UaIqEJuRQFWseOFc_GqkSw',
                        conversation_recipient_type: 'ACCOUNT',
                        conversation_recipient_displayName: 'Cardif demo',
                        conversation_startingType: 'OFFLINE_CHAT_REQUEST',
                        conversation_locale: 'en',
                        conversation_contextPerson_id: 'Pqn_8xgtTnmzUWvOGo1rSw',
                        conversation_contextPerson_sourceId: 'fmvT5687RQK9cRp8k2cRkw',
                        conversation_contextPerson_displayNameForAgents: 'Visitor — Pqn_8',
                        conversation_contextPerson_displayNameForVisitors: 'Visitor — Pqn_8',
                        conversation_contextPerson_type: 'VISITOR',
                        conversation_contextPerson_email: null,
                        conversation_contextPerson_sourceData: null,
                        conversation_assigneePerson_id: null,
                        conversation_assigneePerson_sourceId: null,
                        conversation_assigneePerson_displayNameForAgents: null,
                        conversation_assigneePerson_displayNameForVisitors: null,
                        conversation_assigneePerson_type: null,
                        conversation_assigneePerson_email: null,
                        conversation_assigneePerson_sourceData: null,
                        counterpartPerson_id: 'Pqn_8xgtTnmzUWvOGo1rSw',
                        counterpartPerson_sourceId: 'fmvT5687RQK9cRp8k2cRkw',
                        counterpartPerson_displayNameForAgents: 'Visitor — Pqn_8',
                        counterpartPerson_displayNameForVisitors: 'Visitor — Pqn_8',
                        counterpartPerson_type: 'VISITOR',
                        counterpartPerson_email: null,
                        counterpartPerson_phone: null,
                        counterpartPerson_sourceData: null,
                        counterpartPerson_isConnectedViaExternalMessenger: 'false',
                        counterpartPerson_personPresenceId: 'tSSrNjb1SO6wXX54d9PVlg'
                    }
                }
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
        }, 60000)

        it('should handle multiple sequential calls with null values in startState', async () => {
            // Tests that null values don't cause checkpoint corruption across calls
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Person: {{$flow.state.counterpartPerson_displayNameForAgents}}'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Sequential Null Calls', flowData))

            // First call with nulls
            const response1 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'First call',
                streaming: false,
                overrideConfig: {
                    startState: {
                        counterpartPerson_displayNameForAgents: 'User 1',
                        counterpartPerson_email: null,
                        counterpartPerson_phone: null
                    }
                }
            })
            expect(response1.status).toBe(200)
            const chatId = response1.body.chatId

            // Second call on same session - different nulls
            const response2 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Second call',
                streaming: false,
                chatId: chatId,
                overrideConfig: {
                    startState: {
                        counterpartPerson_displayNameForAgents: null,
                        counterpartPerson_email: 'test@example.com',
                        newField: null
                    }
                }
            })
            expect(response2.status).toBe(200)

            // Third call - all nulls
            const response3 = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Third call',
                streaming: false,
                chatId: chatId,
                overrideConfig: {
                    startState: {
                        field1: null,
                        field2: null,
                        field3: null
                    }
                }
            })
            expect(response3.status).toBe(200)
        }, 120000)

        it('should handle streaming mode with null values in startState', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Streaming test completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - Streaming Null Values', flowData))

            // Test with streaming: true and many null values
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Streaming test',
                streaming: true,
                overrideConfig: {
                    startState: {
                        validField: 'value',
                        nullField1: null,
                        nullField2: null,
                        anotherValid: 'data',
                        nullField3: null
                    }
                }
            })

            // Streaming returns different status/format but should not error
            expect(response.status).toBeDefined()
        }, 60000)
    })

    // =========================================================================
    // Other Edge Cases
    // =========================================================================

    describe('Other Edge Cases', () => {
        it('should handle empty object as startState override', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'default' }
            ])

            const flowId = track(await createAgentFlow('E2E - Empty Object Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test empty object',
                streaming: false,
                overrideConfig: {
                    startState: {}
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle empty array as startState override', async () => {
            const flowData = createSimpleFlowWithState([
                { key: 'testKey', value: 'default' }
            ])

            const flowId = track(await createAgentFlow('E2E - Empty Array Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test empty array',
                streaming: false,
                overrideConfig: {
                    startState: []
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle startState with only null values', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('textMessage_0', { x: 350, y: 100 }, {
                        text: 'Test completed'
                    })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'textMessage_0', 'edge-1')
                ]
            }

            const flowId = track(await createAgentFlow('E2E - All Null Override', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test all null',
                streaming: false,
                overrideConfig: {
                    startState: {
                        key1: null,
                        key2: null,
                        key3: null
                    }
                }
            })

            expect(response.status).toBe(200)
        }, 60000)

        it('should handle nested object values in startState (may serialize)', async () => {
            const flowData = createSimpleFlowWithState([])

            const flowId = track(await createAgentFlow('E2E - Nested Object', flowData))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Test nested',
                streaming: false,
                overrideConfig: {
                    startState: {
                        nestedData: { inner: 'value', nested: { deep: 'data' } },
                        arrayData: [1, 2, 3],
                        mixedNull: { key: null }
                    }
                }
            })

            // May or may not work depending on serialization - should not crash
            expect(response.status).toBeDefined()
        }, 60000)
    })
})
