import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { INodeData, ICommonObject } from '../../../src/Interface'

// Mock the interrupt function from @langchain/langgraph
// The interrupt() function throws GraphInterrupt on first call, and returns humanInput on resume
// For testing, we simulate the "resume" behavior by returning a mock humanInput
let mockInterruptReturnValue: any = undefined
vi.mock('@langchain/langgraph', () => ({
    interrupt: vi.fn(() => {
        if (mockInterruptReturnValue === undefined) {
            // Simulate GraphInterrupt by throwing
            const error = new Error('GraphInterrupt')
            error.name = 'GraphInterrupt'
            throw error
        }
        return mockInterruptReturnValue
    })
}))

describe('HumanInput Agentflow Node', () => {
    let nodeClass: any
    let HumanInput_Agentflow: any

    beforeEach(async () => {
        // Reset mock before each test
        mockInterruptReturnValue = undefined
        vi.clearAllMocks()

        const module = await import('./HumanInput')
        HumanInput_Agentflow = module.nodeClass
        nodeClass = new HumanInput_Agentflow()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Human Input')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('humanInputAgentflow')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('HumanInput')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Agent Flows')
        })

        it('should have correct description', () => {
            expect(nodeClass.description).toBe('Request human input, approval or rejection during execution')
        })

        it('should have correct color', () => {
            expect(nodeClass.color).toBe('#6E6EFD')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses).toContain('HumanInput')
        })
    })

    describe('Input Configuration', () => {
        it('should have correct number of inputs', () => {
            expect(nodeClass.inputs).toBeDefined()
            expect(nodeClass.inputs.length).toBe(5)
        })

        it('should have humanInputDescriptionType input', () => {
            const descriptionTypeInput = nodeClass.inputs.find((input: any) => input.name === 'humanInputDescriptionType')
            expect(descriptionTypeInput).toBeDefined()
            expect(descriptionTypeInput.label).toBe('Description Type')
            expect(descriptionTypeInput.type).toBe('options')
            expect(descriptionTypeInput.options).toHaveLength(2)
        })

        it('should have humanInputDescription input with acceptVariable', () => {
            const descriptionInput = nodeClass.inputs.find((input: any) => input.name === 'humanInputDescription')
            expect(descriptionInput).toBeDefined()
            expect(descriptionInput.label).toBe('Description')
            expect(descriptionInput.type).toBe('string')
            expect(descriptionInput.acceptVariable).toBe(true)
        })

        it('should have humanInputEnableFeedback input', () => {
            const feedbackInput = nodeClass.inputs.find((input: any) => input.name === 'humanInputEnableFeedback')
            expect(feedbackInput).toBeDefined()
            expect(feedbackInput.label).toBe('Enable Feedback')
            expect(feedbackInput.type).toBe('boolean')
            expect(feedbackInput.default).toBe(true)
        })
    })

    describe('Output Configuration', () => {
        it('should have correct outputs', () => {
            expect(nodeClass.outputs).toBeDefined()
            expect(nodeClass.outputs.length).toBe(2)

            const proceedOutput = nodeClass.outputs.find((output: any) => output.name === 'proceed')
            expect(proceedOutput).toBeDefined()
            expect(proceedOutput.label).toBe('Proceed')

            const rejectOutput = nodeClass.outputs.find((output: any) => output.name === 'reject')
            expect(rejectOutput).toBeDefined()
            expect(rejectOutput.label).toBe('Reject')
        })
    })

    describe('run method - Initial execution (triggers interrupt)', () => {
        describe('With user-defined description', () => {
            it('should throw GraphInterrupt on first execution', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-1',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        humanInputDescription: 'Please confirm your action',
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    pastChatHistory: []
                }

                // First execution should trigger interrupt (throw GraphInterrupt)
                await expect(nodeClass.run(nodeData, '', options)).rejects.toThrow('GraphInterrupt')
            })
        })
    })

    describe('run method - Resume after interrupt (with humanInput response)', () => {
        it('should handle proceed response', async () => {
            // Set up mock to return proceed response (simulating resume)
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: 'User approved'
            }

            const nodeData: INodeData = {
                id: 'test-node-8',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Do you approve?',
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: { someState: 'value' }, messages: [] }, options)

            expect(result).toBeDefined()
            expect(result.output.conditions).toBeDefined()
            expect(result.output.conditions[0].type).toBe('proceed')
            expect(result.output.conditions[0].isFulfilled).toBe(true)
            expect(result.output.conditions[0].feedback).toBe('User approved')
            expect(result.output.conditions[1].isFulfilled).toBe(false)
        })

        it('should handle reject response', async () => {
            // Set up mock to return reject response (simulating resume)
            mockInterruptReturnValue = {
                type: 'reject',
                startNodeId: 'start-node-1',
                feedback: 'User rejected'
            }

            const nodeData: INodeData = {
                id: 'test-node-9',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Do you approve?',
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            expect(result.output.conditions[0].isFulfilled).toBe(false)
            expect(result.output.conditions[1].type).toBe('reject')
            expect(result.output.conditions[1].isFulfilled).toBe(true)
            expect(result.output.conditions[1].feedback).toBe('User rejected')
        })

        it('should not include feedback when feedback disabled', async () => {
            // Set up mock to return proceed response
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: 'This should not appear'
            }

            const nodeData: INodeData = {
                id: 'test-node-10',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Do you approve?',
                    humanInputEnableFeedback: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            expect(result.output.conditions[0].feedback).toBeUndefined()
        })

        it('should add feedback to messages when present', async () => {
            // Set up mock to return proceed response with feedback
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: 'User feedback message'
            }

            const nodeData: INodeData = {
                id: 'test-node-11',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Do you approve?',
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            // Check that messages array contains the feedback as HumanMessage
            expect(result.messages).toBeDefined()
            expect(result.messages.length).toBe(2) // AIMessage (description) + HumanMessage (feedback)
            // Second message should be HumanMessage with feedback
            expect(result.messages[1].content).toBe('User feedback message')
        })
    })

    describe('Output Structure', () => {
        it('should have correct output structure after resume', async () => {
            // Set up mock to return proceed response
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: ''
            }

            const nodeData: INodeData = {
                id: 'test-node-12',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Test description',
                    humanInputEnableFeedback: true
                },
                inputParams: [
                    { name: 'humanInputDescriptionType', type: 'options' },
                    { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                    { name: 'humanInputEnableFeedback', type: 'boolean' }
                ]
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: { test: 'state' }, messages: [] }, options)

            expect(result).toHaveProperty('messages')
            expect(result).toHaveProperty('state')
            expect(result).toHaveProperty('output')
            expect(result).toHaveProperty('input')
            expect(result).toHaveProperty('chatHistory')

            expect(result.output).toHaveProperty('conditions')
            expect(result.output).toHaveProperty('content')
            expect(result.state).toEqual({ test: 'state' })
        })
    })

    describe('generateDescription method (internal)', () => {
        it('should use user-defined description when provided', async () => {
            // We can test the description generation by checking the interrupt payload
            // or by checking the output content after resume
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: ''
            }

            const nodeData: INodeData = {
                id: 'test-node-13',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    humanInputDescription: 'Custom description here',
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            expect(result.output.content).toBe('Custom description here')
        })

        it('should use fallback description when no user description provided', async () => {
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: ''
            }

            const nodeData: INodeData = {
                id: 'test-node-14',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    // No humanInputDescription
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            // Should use default "Do you want to proceed?"
            expect(result.output.content).toBe('Do you want to proceed?')
        })

        it('should include last message in fallback when available', async () => {
            mockInterruptReturnValue = {
                type: 'proceed',
                startNodeId: 'start-node-1',
                feedback: ''
            }

            const nodeData: INodeData = {
                id: 'test-node-15',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInputDescriptionType: 'fixed',
                    // No humanInputDescription - will use fallback
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                pastChatHistory: [
                    { role: 'assistant', content: 'Previous LLM response' }
                ]
            }

            const result = await nodeClass.run(nodeData, { state: {}, messages: [] }, options)

            // Should include last message content in fallback
            expect(result.output.content).toContain('Previous LLM response')
            expect(result.output.content).toContain('Do you want to proceed?')
        })
    })
})
