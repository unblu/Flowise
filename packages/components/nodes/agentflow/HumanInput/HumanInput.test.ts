import { describe, it, expect, beforeEach } from 'vitest'
import type { INodeData, ICommonObject } from '../../../src/Interface'

describe('HumanInput Agentflow Node', () => {
    let nodeClass: any
    let HumanInput_Agentflow: any

    beforeEach(async () => {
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

    describe('run method - Initial display (no humanInput)', () => {
        describe('With user-defined description', () => {
            it('should use user-defined description as-is', async () => {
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
                    agentflowRuntime: {
                        state: {},
                        chatHistory: [{ role: 'assistant', content: 'LLM Output from previous node' }]
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                expect(result).toBeDefined()
                expect(result.output.content).toBe('Please confirm your action')
                expect(result.output.content).not.toContain('LLM Output from previous node')
            })

            it('should use empty string if user explicitly enters empty string or spaces', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-2',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        humanInputDescription: '', // User explicitly set empty string (or it's a field value)
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {},
                        chatHistory: [{ role: 'assistant', content: 'LLM Output' }]
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                // If empty string is provided as a value, it should be used (not LLM fallback)
                expect(result.output.content).toBe('')
                expect(result.output.content).not.toContain('LLM Output')
            })

            it('should handle variable that evaluates to empty string', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-3',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        humanInputDescription: '', // Variable {{question}} evaluated to empty string
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {},
                        chatHistory: [{ role: 'assistant', content: 'LLM Output' }]
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                // Should use empty string, NOT the LLM output
                expect(result.output.content).toBe('')
                expect(result.output.content).not.toContain('LLM Output')
            })

            it('should handle variable that evaluates to actual value', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-4',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        humanInputDescription: 'User asked: What is the weather?', // Variable {{question}} evaluated
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {},
                        chatHistory: [{ role: 'assistant', content: 'LLM Output' }]
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                expect(result.output.content).toBe('User asked: What is the weather?')
                expect(result.output.content).not.toContain('LLM Output')
            })
        })

        describe('Without user-defined description (fallback to LLM output)', () => {
            it('should use LLM output with default text when no description provided', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-5',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        // No humanInputDescription field at all
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {},
                        chatHistory: [{ role: 'assistant', content: 'LLM says: Process this?' }]
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                expect(result.output.content).toContain('LLM says: Process this?')
                expect(result.output.content).toContain('Do you want to proceed?')
                expect(result.output.content).toBe('LLM says: Process this?\n\nDo you want to proceed?')
            })

            it('should use only default text when no description and no chat history', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-6',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed',
                        humanInputEnableFeedback: true
                    },
                    inputParams: [
                        { name: 'humanInputDescriptionType', type: 'options' },
                        { name: 'humanInputDescription', type: 'string', acceptVariable: true },
                        { name: 'humanInputEnableFeedback', type: 'boolean' }
                    ]
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {},
                        chatHistory: []
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                expect(result.output.content).toBe('Do you want to proceed?')
            })

            it('should handle undefined inputs gracefully', async () => {
                const nodeData: INodeData = {
                    id: 'test-node-7',
                    label: 'Test Human Input',
                    name: 'humanInputAgentflow',
                    version: 1,
                    type: 'HumanInput',
                    baseClasses: ['HumanInput'],
                    category: 'Agent Flows',
                    inputs: {
                        humanInputDescriptionType: 'fixed'
                        // humanInputDescription is not defined
                    },
                    inputParams: []
                }

                const options: ICommonObject = {
                    agentflowRuntime: {
                        state: {}
                    },
                    pastChatHistory: []
                }

                const result = await nodeClass.run(nodeData, '', options)

                expect(result.output.content).toBe('Do you want to proceed?')
            })
        })
    })

    describe('run method - With humanInput response', () => {
        it('should handle proceed response', async () => {
            const nodeData: INodeData = {
                id: 'test-node-8',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInput: JSON.stringify({
                        type: 'proceed',
                        startNodeId: 'start-node-1',
                        feedback: 'User approved'
                    }),
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: { someState: 'value' },
                    chatHistory: []
                },
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result).toBeDefined()
            expect(result.output.conditions).toBeDefined()
            expect(result.output.conditions[0].type).toBe('proceed')
            expect(result.output.conditions[0].isFulfilled).toBe(true)
            expect(result.output.conditions[0].feedback).toBe('User approved')
            expect(result.output.conditions[1].isFulfilled).toBe(false)
        })

        it('should handle reject response', async () => {
            const nodeData: INodeData = {
                id: 'test-node-9',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInput: JSON.stringify({
                        type: 'reject',
                        startNodeId: 'start-node-1',
                        feedback: 'User rejected'
                    }),
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: {},
                    chatHistory: []
                },
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.conditions[0].isFulfilled).toBe(false)
            expect(result.output.conditions[1].type).toBe('reject')
            expect(result.output.conditions[1].isFulfilled).toBe(true)
            expect(result.output.conditions[1].feedback).toBe('User rejected')
        })

        it('should not include feedback when feedback disabled', async () => {
            const nodeData: INodeData = {
                id: 'test-node-10',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInput: JSON.stringify({
                        type: 'proceed',
                        startNodeId: 'start-node-1',
                        feedback: 'This should not appear'
                    }),
                    humanInputEnableFeedback: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: {},
                    chatHistory: []
                },
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.conditions[0].feedback).toBeUndefined()
        })

        it('should add feedback to chatHistory when present', async () => {
            const nodeData: INodeData = {
                id: 'test-node-11',
                label: 'Test Human Input',
                name: 'humanInputAgentflow',
                version: 1,
                type: 'HumanInput',
                baseClasses: ['HumanInput'],
                category: 'Agent Flows',
                inputs: {
                    humanInput: JSON.stringify({
                        type: 'proceed',
                        startNodeId: 'start-node-1',
                        feedback: 'User feedback message'
                    }),
                    humanInputEnableFeedback: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: {},
                    chatHistory: []
                },
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.chatHistory).toBeDefined()
            expect(result.chatHistory).toHaveLength(1)
            expect(result.chatHistory[0].role).toBe('user')
            expect(result.chatHistory[0].content).toBe('User feedback message')
        })
    })

    describe('Output Structure', () => {
        it('should have correct output structure for initial display', async () => {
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
                agentflowRuntime: {
                    state: { test: 'state' }
                },
                pastChatHistory: []
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result).toHaveProperty('id')
            expect(result).toHaveProperty('name')
            expect(result).toHaveProperty('input')
            expect(result).toHaveProperty('output')
            expect(result).toHaveProperty('state')
            expect(result).toHaveProperty('chatHistory')

            expect(result.output).toHaveProperty('content')
            expect(result.state).toEqual({ test: 'state' })
        })
    })
})
