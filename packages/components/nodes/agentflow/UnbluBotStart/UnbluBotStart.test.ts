import { describe, it, expect, beforeEach } from 'vitest'

describe('UnbluBotStart_Agentflow', () => {
    let UnbluBotStart_Agentflow: any
    let node: any

    beforeEach(async () => {
        const module = await import('./UnbluBotStart')
        UnbluBotStart_Agentflow = module.nodeClass
        node = new UnbluBotStart_Agentflow()
    })

    describe('Node Configuration', () => {
        it('should have correct label and name', () => {
            expect(node.label).toBe('Dialog Bot Start')
            expect(node.name).toBe('unbluBotStartAgentflow')
        })

        it('should have type "Start"', () => {
            expect(node.type).toBe('Start')
        })

        it('should have category "Start nodes"', () => {
            expect(node.category).toBe('Start nodes')
        })

        it('should have Unblu brand color', () => {
            expect(node.color).toBe('#00A3E0')
        })

        it('should hide input anchor', () => {
            expect(node.hideInput).toBe(true)
        })
    })

    describe('Predefined Unblu State Variables', () => {
        it('should have all conversation base variables', () => {
            const variables = UnbluBotStart_Agentflow.getUnbluStateVariables()
            const keys = variables.map((v: { key: string }) => v.key)

            expect(keys).toContain('conversation_id')
            expect(keys).toContain('conversation_state')
            expect(keys).toContain('conversation_contextPersonId')
            expect(keys).toContain('conversation_assigneePersonId')
            expect(keys).toContain('conversation_recipient_type')
            expect(keys).toContain('conversation_recipient_Id')
            expect(keys).toContain('conversation_recipient_displayName')
            expect(keys).toContain('conversation_startingType')
            expect(keys).toContain('conversation_topic')
            expect(keys).toContain('conversation_visitorData')
            expect(keys).toContain('conversation_sourceId')
            expect(keys).toContain('conversation_locale')
        })

        it('should have all context person variables', () => {
            const variables = UnbluBotStart_Agentflow.getUnbluStateVariables()
            const keys = variables.map((v: { key: string }) => v.key)

            expect(keys).toContain('conversation_contextPerson_id')
            expect(keys).toContain('conversation_contextPerson_sourceId')
            expect(keys).toContain('conversation_contextPerson_firstName')
            expect(keys).toContain('conversation_contextPerson_lastName')
            expect(keys).toContain('conversation_contextPerson_displayName')
            expect(keys).toContain('conversation_contextPerson_type')
            expect(keys).toContain('conversation_contextPerson_email')
            expect(keys).toContain('conversation_contextPerson_sourceData')
        })

        it('should have all assignee person variables', () => {
            const variables = UnbluBotStart_Agentflow.getUnbluStateVariables()
            const keys = variables.map((v: { key: string }) => v.key)

            expect(keys).toContain('conversation_assigneePerson_id')
            expect(keys).toContain('conversation_assigneePerson_sourceId')
            expect(keys).toContain('conversation_assigneePerson_displayNameForAgents')
            expect(keys).toContain('conversation_assigneePerson_displayNameForVisitors')
            expect(keys).toContain('conversation_assigneePerson_type')
            expect(keys).toContain('conversation_assigneePerson_email')
            expect(keys).toContain('conversation_assigneePerson_sourceData')
        })

        it('should have exactly 27 predefined variables', () => {
            const variables = UnbluBotStart_Agentflow.getUnbluStateVariables()
            expect(variables).toHaveLength(27)
        })

        it('should have empty default values', () => {
            const variables = UnbluBotStart_Agentflow.getUnbluStateVariables()
            variables.forEach((v: { key: string; value: string }) => {
                expect(v.value).toBe('')
            })
        })
    })

    describe('run() method', () => {
        const createNodeData = (inputs: Record<string, any> = {}) => ({
            inputs: {
                startInputType: 'chatInput',
                ...inputs
            }
        })

        describe('State Persistence', () => {
            it('should ALWAYS have persistState enabled', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                expect(result.output.persistState).toBe(true)
            })

            it('should include all Unblu state variables in output state', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                const unbluVariables = UnbluBotStart_Agentflow.getUnbluStateVariables()
                unbluVariables.forEach((v: { key: string }) => {
                    expect(result.state).toHaveProperty(v.key)
                })
            })

            it('should merge persisted state from input', async () => {
                const nodeData = createNodeData()
                const inputWithState = {
                    question: 'Hello',
                    state: {
                        conversation_state: 'active',
                        conversation_topic: 'Support Request',
                        customVar: 'customValue'
                    }
                }

                const result = await node.run(nodeData, inputWithState, {})

                expect(result.state.conversation_state).toBe('active')
                expect(result.state.conversation_topic).toBe('Support Request')
                expect(result.state.customVar).toBe('customValue')
            })

            it('should preserve persisted state across multiple runs', async () => {
                const nodeData = createNodeData()

                // First run - set some state
                const firstInput = {
                    question: 'First message',
                    state: {
                        conversation_contextPerson_firstName: 'John',
                        conversation_contextPerson_lastName: 'Doe'
                    }
                }
                const firstResult = await node.run(nodeData, firstInput, {})

                // Second run - state should be preserved and can be extended
                const secondInput = {
                    question: 'Second message',
                    state: {
                        ...firstResult.state,
                        conversation_contextPerson_email: 'john@example.com'
                    }
                }
                const secondResult = await node.run(nodeData, secondInput, {})

                expect(secondResult.state.conversation_contextPerson_firstName).toBe('John')
                expect(secondResult.state.conversation_contextPerson_lastName).toBe('Doe')
                expect(secondResult.state.conversation_contextPerson_email).toBe('john@example.com')
            })
        })

        describe('Additional Flow State', () => {
            it('should merge additional state variables with Unblu variables', async () => {
                const nodeData = createNodeData({
                    startState: JSON.stringify([
                        { key: 'customKey1', value: 'customValue1' },
                        { key: 'customKey2', value: 'customValue2' }
                    ])
                })

                const result = await node.run(nodeData, 'Hello', {})

                // Should have Unblu variables
                expect(result.state).toHaveProperty('conversation_state')
                // Should have custom variables
                expect(result.state.customKey1).toBe('customValue1')
                expect(result.state.customKey2).toBe('customValue2')
            })

            it('should allow additional state to override Unblu defaults', async () => {
                const nodeData = createNodeData({
                    startState: JSON.stringify([{ key: 'conversation_locale', value: 'de-DE' }])
                })

                const result = await node.run(nodeData, 'Hello', {})

                expect(result.state.conversation_locale).toBe('de-DE')
            })

            it('should throw error for invalid additional state JSON', async () => {
                const nodeData = createNodeData({
                    startState: 'invalid json {'
                })

                await expect(node.run(nodeData, 'Hello', {})).rejects.toThrow('Invalid Additional Flow State')
            })
        })

        describe('Chat Input', () => {
            it('should handle string input', async () => {
                const nodeData = createNodeData({ startInputType: 'chatInput' })
                const result = await node.run(nodeData, 'Hello World', {})

                expect(result.output.question).toBe('Hello World')
                expect(result.messages).toHaveLength(1)
                expect(result.messages[0].content).toBe('Hello World')
            })

            it('should handle object input with question property', async () => {
                const nodeData = createNodeData({ startInputType: 'chatInput' })
                const result = await node.run(nodeData, { question: 'Hello from object' }, {})

                expect(result.output.question).toBe('Hello from object')
            })

            it('should handle object input with __userInput property', async () => {
                const nodeData = createNodeData({ startInputType: 'chatInput' })
                const result = await node.run(nodeData, { __userInput: 'Hello from userInput' }, {})

                expect(result.output.question).toBe('Hello from userInput')
            })
        })

        describe('Form Input', () => {
            it('should handle form input type', async () => {
                const nodeData = createNodeData({
                    startInputType: 'formInput',
                    formTitle: 'Contact Form',
                    formDescription: 'Please fill out this form',
                    formInputTypes: [{ type: 'string', label: 'Name', name: 'userName' }]
                })

                const result = await node.run(nodeData, { form: { userName: 'John' } }, {})

                expect(result.output.form.title).toBe('Contact Form')
                expect(result.output.form.description).toBe('Please fill out this form')
                expect(result.output.formData).toEqual({ userName: 'John' })
            })
        })

        describe('Ephemeral Memory', () => {
            it('should set ephemeralMemory flag when enabled', async () => {
                const nodeData = createNodeData({ startEphemeralMemory: true })
                const result = await node.run(nodeData, 'Hello', {})

                expect(result.output.ephemeralMemory).toBe(true)
            })

            it('should not set ephemeralMemory flag when disabled', async () => {
                const nodeData = createNodeData({ startEphemeralMemory: false })
                const result = await node.run(nodeData, 'Hello', {})

                expect(result.output.ephemeralMemory).toBeUndefined()
            })
        })

        describe('LangGraph Compatibility', () => {
            it('should return messages array', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                expect(Array.isArray(result.messages)).toBe(true)
            })

            it('should return state object', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                expect(typeof result.state).toBe('object')
            })

            it('should return output object', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                expect(typeof result.output).toBe('object')
            })

            it('should return input object for UI display', async () => {
                const nodeData = createNodeData()
                const result = await node.run(nodeData, 'Hello', {})

                expect(typeof result.input).toBe('object')
            })
        })
    })
})
