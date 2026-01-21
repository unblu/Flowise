import { describe, it, expect, beforeEach } from 'vitest'
import type { INodeData, ICommonObject } from '../../../src/Interface'

describe('FinishDialog Agentflow Node', () => {
    let nodeClass: any
    let FinishDialog_Agentflow: any

    beforeEach(async () => {
        const module = await import('./FinishDialog')
        FinishDialog_Agentflow = module.nodeClass
        nodeClass = new FinishDialog_Agentflow()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Finish Dialog')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('finishDialogAgentflow')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('FinishDialog')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('finish.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Flow Control')
        })

        it('should have correct description', () => {
            expect(nodeClass.description).toBe('Ends the dialog. Depending on the reason given and whether the dialog takes place during onboarding, reboarding, or offboarding, this will have specific effects.')
        })

        it('should have correct color', () => {
            expect(nodeClass.color).toBe('#d32f2f')
        })

        it('should hide output', () => {
            expect(nodeClass.hideOutput).toBe(true)
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses).toContain('FinishDialog')
        })
    })

    describe('Input Configuration', () => {
        it('should have resultCode input', () => {
            expect(nodeClass.inputs).toBeDefined()
            expect(nodeClass.inputs.length).toBe(1)

            const resultCodeInput = nodeClass.inputs[0]
            expect(resultCodeInput.name).toBe('reason')
            expect(resultCodeInput.label).toBe('Reason')
            expect(resultCodeInput.type).toBe('options')
        })

        it('should have three result code options', () => {
            const resultCodeInput = nodeClass.inputs[0]
            expect(resultCodeInput.options).toBeDefined()
            expect(resultCodeInput.options.length).toBe(3)
        })

        it('should have HAND_OFF option with correct properties', () => {
            const resultCodeInput = nodeClass.inputs[0]
            const handOffOption = resultCodeInput.options.find((opt: any) => opt.name === 'HAND_OFF')

            expect(handOffOption).toBeDefined()
            expect(handOffOption.label).toBe('Hand Off')
            expect(handOffOption.description).toBe('Hand off the conversation to a human agent')
        })

        it('should have SOLVED option with correct properties', () => {
            const resultCodeInput = nodeClass.inputs[0]
            const solvedOption = resultCodeInput.options.find((opt: any) => opt.name === 'SOLVED')

            expect(solvedOption).toBeDefined()
            expect(solvedOption.label).toBe('Solved')
            expect(solvedOption.description).toBe('The conversation was solved successfully')
        })

        it('should have ABORTED option with correct properties', () => {
            const resultCodeInput = nodeClass.inputs[0]
            const abortedOption = resultCodeInput.options.find((opt: any) => opt.name === 'ABORTED')

            expect(abortedOption).toBeDefined()
            expect(abortedOption.label).toBe('Aborted')
            expect(abortedOption.description).toBe('The conversation was aborted')
        })

        it('should have SOLVED as default', () => {
            const resultCodeInput = nodeClass.inputs[0]
            expect(resultCodeInput.default).toBe('SOLVED')
        })
    })

    describe('run method - SOLVED result code', () => {
        it('should return correct output for SOLVED', async () => {
            const nodeData: INodeData = {
                id: 'test-node-1',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            // Use LangGraph-compatible input format
            const result = await nodeClass.run(nodeData, { state: {} }, options)

            expect(result).toBeDefined()
            expect(result.input.resultCode).toBe('SOLVED')
            expect(result.output.resultCode).toBe('SOLVED')
            expect(result.output.isFinished).toBe(true)
            expect(result.output.content).toBe('This conversation has been resolved. Thank you!')
        })
    })

    describe('run method - HAND_OFF result code', () => {
        it('should return correct output for HAND_OFF', async () => {
            const nodeData: INodeData = {
                id: 'test-node-2',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'HAND_OFF'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            // Use LangGraph-compatible input format with state
            const result = await nodeClass.run(nodeData, { state: { someKey: 'someValue' } }, options)

            expect(result.output.resultCode).toBe('HAND_OFF')
            expect(result.output.isFinished).toBe(true)
            expect(result.output.content).toBe('This conversation will be handed off to a human agent.')
            expect(result.state).toEqual({ someKey: 'someValue' })
        })
    })

    describe('run method - ABORTED result code', () => {
        it('should return correct output for ABORTED', async () => {
            const nodeData: INodeData = {
                id: 'test-node-3',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'ABORTED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            expect(result.output.resultCode).toBe('ABORTED')
            expect(result.output.isFinished).toBe(true)
            expect(result.output.content).toBe('This conversation has been terminated.')
        })
    })

    describe('run method - Edge Cases', () => {
        it('should handle missing resultCode with default', async () => {
            const nodeData: INodeData = {
                id: 'test-node-4',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {},
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Should default to SOLVED
            expect(result.output.resultCode).toBe('SOLVED')
            expect(result.output.content).toBe('This conversation has been resolved. Thank you!')
        })

        it('should handle undefined inputs gracefully', async () => {
            const nodeData: INodeData = {
                id: 'test-node-5',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: undefined as any,
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Should default to SOLVED
            expect(result.output.resultCode).toBe('SOLVED')
            expect(result.output.isFinished).toBe(true)
        })

        it('should handle invalid resultCode with fallback', async () => {
            const nodeData: INodeData = {
                id: 'test-node-6',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'INVALID_CODE'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Should still work with the invalid code (validation happens in buildAgentflow.ts)
            expect(result.output.resultCode).toBe('INVALID_CODE')
            expect(result.output.isFinished).toBe(true)
            expect(result.output.content).toBe('This conversation has been resolved. Thank you!')
        })

        it('should preserve state from LangGraph input', async () => {
            const testState = {
                userId: '123',
                conversationId: 'abc',
                metadata: { key: 'value' }
            }

            const nodeData: INodeData = {
                id: 'test-node-7',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            // Pass state via LangGraph-compatible input
            const result = await nodeClass.run(nodeData, { state: testState }, options)

            expect(result.state).toEqual(testState)
        })

        it('should handle empty input (no state)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-8',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            // Pass empty string input (no state object)
            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.resultCode).toBe('SOLVED')
            expect(result.output.isFinished).toBe(true)
            // When input has no state, getStateFromInput returns {}
            expect(result.state).toEqual({})
        })
    })

    describe('Output Structure', () => {
        it('should have correct output structure', async () => {
            const nodeData: INodeData = {
                id: 'test-node-9',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Check LangGraph-compatible output structure
            expect(result).toHaveProperty('messages')
            expect(result).toHaveProperty('state')
            expect(result).toHaveProperty('output')
            expect(result).toHaveProperty('input')

            // Check input structure
            expect(result.input).toHaveProperty('resultCode')

            // Check output structure
            expect(result.output).toHaveProperty('resultCode')
            expect(result.output).toHaveProperty('isFinished')
            expect(result.output).toHaveProperty('content')

            // Ensure no extra fields in output
            expect(Object.keys(result.output).length).toBe(3)
        })

        it('should not have message field in output (only content)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-10',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Should NOT have 'message' field (only 'content')
            expect(result.output).not.toHaveProperty('message')
            expect(result.output).toHaveProperty('content')
        })

        it('should include messages array with AIMessage', async () => {
            const nodeData: INodeData = {
                id: 'test-node-11',
                label: 'Test Finish Dialog',
                name: 'finishDialogAgentflow',
                version: 1,
                type: 'FinishDialog',
                baseClasses: ['FinishDialog'],
                category: 'Agent Flows',
                inputs: {
                    reason: 'SOLVED'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, { state: {} }, options)

            // Should have messages array for LangGraph compatibility
            expect(result.messages).toBeDefined()
            expect(Array.isArray(result.messages)).toBe(true)
            expect(result.messages.length).toBe(1)
            expect(result.messages[0].content).toBe('This conversation has been resolved. Thank you!')
        })
    })
})
