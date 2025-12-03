import { describe, it, expect, vi } from 'vitest'
import { buildNodeInput } from '../../../src/utils/langgraph/nodes/nodeFactory'
import { AgentStateType } from '../../../src/utils/langgraph/state/annotation'
import { HumanMessage, AIMessage } from '@langchain/core/messages'
import { IReactFlowNode } from '../../../src/Interface'

// Mock the logger
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

export function nodeFactoryTest() {
    describe('nodeFactory', () => {
        describe('buildNodeInput', () => {
            const createMockNode = (name: string): IReactFlowNode =>
                ({
                    id: `${name}_0`,
                    type: 'agentFlow',
                    position: { x: 0, y: 0 },
                    data: {
                        name,
                        type: name.replace(/Agentflow/, ''),
                        label: name
                    }
                }) as IReactFlowNode

            describe('Start node handling', () => {
                it('should return __userInput for startAgentflow node', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: 'Another user question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('startAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toBe('Another user question')
                })

                it('should return empty string if __userInput is undefined', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('startAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toBe('')
                })
            })

            describe('Regular node handling', () => {
                it('should return full state object for non-start nodes', () => {
                    const messages = [new HumanMessage('Hello'), new AIMessage('Hi there!')]
                    const state = {
                        messages,
                        state: { customKey: 'customValue' },
                        output: { result: 'previous' },
                        __userInput: 'User question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('llmAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input).toEqual({
                        messages,
                        state: { customKey: 'customValue' },
                        __userInput: 'User question'
                    })
                })

                it('should include messages array', () => {
                    const messages = [new HumanMessage('Test message')]
                    const state = {
                        messages,
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('agentAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toEqual(messages)
                    expect(input.messages.length).toBe(1)
                })

                it('should include workflow state', () => {
                    const state = {
                        messages: [],
                        state: {
                            userName: 'John',
                            sessionData: { count: 5 }
                        },
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('conditionAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.state.userName).toBe('John')
                    expect(input.state.sessionData.count).toBe(5)
                })

                it('should preserve __userInput in input for regular nodes', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: 'Original question',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('humanInputAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.__userInput).toBe('Original question')
                })
            })

            describe('Edge cases', () => {
                it('should handle empty state', () => {
                    const state = {
                        messages: [],
                        state: {},
                        output: null,
                        __userInput: '',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('directReplyAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toEqual([])
                    expect(input.state).toEqual({})
                })

                it('should work with different Agentflow node types', () => {
                    const state = {
                        messages: [],
                        state: { key: 'value' },
                        output: null,
                        __userInput: 'test',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const nodeTypes = [
                        'llmAgentflow',
                        'agentAgentflow',
                        'conditionAgentflow',
                        'conditionAgentAgentflow',
                        'humanInputAgentflow',
                        'directReplyAgentflow',
                        'httpAgentflow',
                        'customFunctionAgentflow',
                        'retrieverAgentflow',
                        'toolAgentflow',
                        'loopAgentflow',
                        'iterationAgentflow',
                        'finishDialogAgentflow'
                    ]

                    for (const nodeName of nodeTypes) {
                        const node = createMockNode(nodeName)
                        const input = buildNodeInput(state, node)

                        expect(input.messages).toBeDefined()
                        expect(input.state).toBeDefined()
                    }
                })

            })

            describe('ExecuteFlow node handling', () => {
                it('should pass full state to ExecuteFlow nodes', () => {
                    const state = {
                        messages: [new HumanMessage('Parent input')],
                        state: { parentKey: 'parentValue' },
                        output: null,
                        __userInput: 'Execute subflow',
                        __humanInput: null,
                        __loopCounters: {}
                    } as AgentStateType

                    const node = createMockNode('executeFlowAgentflow')
                    const input = buildNodeInput(state, node)

                    expect(input.messages).toBeDefined()
                    expect(input.state.parentKey).toBe('parentValue')
                    expect(input.__userInput).toBe('Execute subflow')
                })
            })
        })
    })
}
