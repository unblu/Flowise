import { describe, it, expect } from 'vitest'
import {
    formatToolError,
    formatAgentSteps,
    SOURCE_DOCUMENTS_PREFIX,
    ARTIFACTS_PREFIX,
    TOOL_ARGS_PREFIX
} from './agents'
import { AgentStep, AgentAction } from '@langchain/core/agents'
import { AIMessage, FunctionMessage } from '@langchain/core/messages'

describe('agents', () => {
    describe('Constants', () => {
        it('should have correct SOURCE_DOCUMENTS_PREFIX', () => {
            expect(SOURCE_DOCUMENTS_PREFIX).toBe('\n\n----FLOWISE_SOURCE_DOCUMENTS----\n\n')
        })

        it('should have correct ARTIFACTS_PREFIX', () => {
            expect(ARTIFACTS_PREFIX).toBe('\n\n----FLOWISE_ARTIFACTS----\n\n')
        })

        it('should have correct TOOL_ARGS_PREFIX', () => {
            expect(TOOL_ARGS_PREFIX).toBe('\n\n----FLOWISE_TOOL_ARGS----\n\n')
        })
    })

    describe('formatToolError', () => {
        it('should format error message with simple params', () => {
            const error = 'Tool execution failed'
            const params = { input: 'test', value: 123 }

            const result = formatToolError(error, params)

            expect(result).toContain('Tool execution failed')
            expect(result).toContain(TOOL_ARGS_PREFIX)
            expect(result).toContain('"input"')
            expect(result).toContain('"test"')
            expect(result).toContain('123')
        })

        it('should format error with nested params', () => {
            const error = 'Nested error'
            const params = {
                user: { name: 'John', id: 123 },
                settings: { enabled: true }
            }

            const result = formatToolError(error, params)

            expect(result).toContain('Nested error')
            expect(result).toContain(TOOL_ARGS_PREFIX)
            expect(result).toContain('user')
            expect(result).toContain('name')
            expect(result).toContain('John')
        })

        it('should handle empty params', () => {
            const error = 'Error occurred'
            const params = {}

            const result = formatToolError(error, params)

            expect(result).toBe('Error occurred' + TOOL_ARGS_PREFIX + '{}')
        })

        it('should handle null params', () => {
            const error = 'Error occurred'
            const params = null

            const result = formatToolError(error, params)

            expect(result).toBe('Error occurred' + TOOL_ARGS_PREFIX + 'null')
        })

        it('should handle undefined params', () => {
            const error = 'Error occurred'
            const params = undefined

            const result = formatToolError(error, params)

            expect(result).toContain('Error occurred')
            expect(result).toContain(TOOL_ARGS_PREFIX)
        })

        it('should handle array params', () => {
            const error = 'Array error'
            const params = [1, 2, 3, 'test']

            const result = formatToolError(error, params)

            expect(result).toContain('Array error')
            expect(result).toContain('[1,2,3,"test"]')
        })

        it('should handle string params', () => {
            const error = 'String error'
            const params = 'simple string'

            const result = formatToolError(error, params)

            expect(result).toContain('String error')
            expect(result).toContain('"simple string"')
        })

        it('should handle number params', () => {
            const error = 'Number error'
            const params = 42

            const result = formatToolError(error, params)

            expect(result).toBe('Number error' + TOOL_ARGS_PREFIX + '42')
        })

        it('should handle boolean params', () => {
            const error = 'Boolean error'
            const params = true

            const result = formatToolError(error, params)

            expect(result).toBe('Boolean error' + TOOL_ARGS_PREFIX + 'true')
        })

        it('should append params to end of error message', () => {
            const error = 'Tool failed at step 3'
            const params = { step: 3 }

            const result = formatToolError(error, params)

            expect(result.startsWith('Tool failed at step 3')).toBe(true)
            expect(result.endsWith('{"step":3}')).toBe(true)
        })

        it('should preserve error message formatting', () => {
            const error = 'Error:\nLine 1\nLine 2'
            const params = { detail: 'info' }

            const result = formatToolError(error, params)

            expect(result).toContain('Error:\nLine 1\nLine 2')
        })

        it('should handle complex nested structures', () => {
            const error = 'Complex error'
            const params = {
                level1: {
                    level2: {
                        level3: {
                            value: 'deep',
                            array: [1, 2, { nested: true }]
                        }
                    }
                }
            }

            const result = formatToolError(error, params)

            expect(result).toContain('Complex error')
            expect(result).toContain('level1')
            expect(result).toContain('level3')
            expect(result).toContain('deep')
            expect(result).toContain('nested')
        })
    })

    describe('formatAgentSteps', () => {
        it('should format steps with messageLog', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'calculator',
                        toolInput: '2+2',
                        log: 'Using calculator',
                        messageLog: [new AIMessage('Calculating 2+2')]
                    } as AgentAction & { messageLog: any },
                    observation: '4'
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(2)
            expect(result[0]).toBeInstanceOf(AIMessage)
            expect(result[1]).toBeInstanceOf(FunctionMessage)
            expect((result[1] as FunctionMessage).content).toBe('4')
            expect((result[1] as FunctionMessage).name).toBe('calculator')
        })

        it('should format steps without messageLog', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'search',
                        toolInput: 'test query',
                        log: 'Searching for test query'
                    },
                    observation: 'Search results'
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(1)
            expect(result[0]).toBeInstanceOf(AIMessage)
            expect((result[0] as AIMessage).content).toBe('Searching for test query')
        })

        it('should handle empty steps array', () => {
            const steps: AgentStep[] = []
            const result = formatAgentSteps(steps)
            expect(result).toEqual([])
        })

        it('should handle multiple steps', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'tool1',
                        toolInput: 'input1',
                        log: 'Using tool1'
                    },
                    observation: 'result1'
                },
                {
                    action: {
                        tool: 'tool2',
                        toolInput: 'input2',
                        log: 'Using tool2'
                    },
                    observation: 'result2'
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(2)
            expect(result[0]).toBeInstanceOf(AIMessage)
            expect(result[1]).toBeInstanceOf(AIMessage)
        })

        it('should handle non-string observation with messageLog', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'api',
                        toolInput: 'request',
                        log: 'API call',
                        messageLog: [new AIMessage('Calling API')]
                    } as AgentAction & { messageLog: any },
                    observation: { status: 200, data: 'success' } as any
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(2)
            expect(result[1]).toBeInstanceOf(FunctionMessage)
            expect((result[1] as FunctionMessage).content).toContain('status')
            expect((result[1] as FunctionMessage).content).toContain('200')
            expect((result[1] as FunctionMessage).content).toContain('success')
        })

        it('should handle null observation', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'nullTool',
                        toolInput: 'input',
                        log: 'Null test',
                        messageLog: [new AIMessage('Testing null')]
                    } as AgentAction & { messageLog: any },
                    observation: null as any
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(2)
            expect(result[1]).toBeInstanceOf(FunctionMessage)
            expect((result[1] as FunctionMessage).content).toBe('null')
        })

        it('should handle array observation', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'arrayTool',
                        toolInput: 'input',
                        log: 'Array test',
                        messageLog: [new AIMessage('Testing array')]
                    } as AgentAction & { messageLog: any },
                    observation: [1, 2, 3] as any
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(2)
            expect(result[1]).toBeInstanceOf(FunctionMessage)
            expect((result[1] as FunctionMessage).content).toBe('[1,2,3]')
        })

        it('should concatenate messageLog with FunctionMessage', () => {
            const aiMsg1 = new AIMessage('Message 1')
            const aiMsg2 = new AIMessage('Message 2')

            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'multiMsg',
                        toolInput: 'input',
                        log: 'Multi message',
                        messageLog: [aiMsg1, aiMsg2]
                    } as AgentAction & { messageLog: any },
                    observation: 'result'
                }
            ]

            const result = formatAgentSteps(steps)

            expect(result).toHaveLength(3)
            expect(result[0]).toBe(aiMsg1)
            expect(result[1]).toBe(aiMsg2)
            expect(result[2]).toBeInstanceOf(FunctionMessage)
        })

        it('should use action.tool as FunctionMessage name', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'customToolName',
                        toolInput: 'input',
                        log: 'Custom tool',
                        messageLog: [new AIMessage('Using custom tool')]
                    } as AgentAction & { messageLog: any },
                    observation: 'output'
                }
            ]

            const result = formatAgentSteps(steps)

            const funcMsg = result[1] as FunctionMessage
            expect(funcMsg.name).toBe('customToolName')
        })

        it('should handle string observation correctly', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'stringTool',
                        toolInput: 'input',
                        log: 'String test',
                        messageLog: [new AIMessage('Testing string')]
                    } as AgentAction & { messageLog: any },
                    observation: 'Simple string observation'
                }
            ]

            const result = formatAgentSteps(steps)

            const funcMsg = result[1] as FunctionMessage
            expect(funcMsg.content).toBe('Simple string observation')
        })

        it('should flatten steps correctly with flatMap', () => {
            const steps: AgentStep[] = [
                {
                    action: {
                        tool: 'tool1',
                        toolInput: 'input1',
                        log: 'Log 1'
                    },
                    observation: 'obs1'
                },
                {
                    action: {
                        tool: 'tool2',
                        toolInput: 'input2',
                        log: 'Log 2',
                        messageLog: [new AIMessage('Msg')]
                    } as AgentAction & { messageLog: any },
                    observation: 'obs2'
                }
            ]

            const result = formatAgentSteps(steps)

            // First step without messageLog produces 1 message
            // Second step with messageLog produces 2 messages
            expect(result).toHaveLength(3)
        })
    })
})
