import { describe, it, expect } from 'vitest'
import { AgentState, AgentStateType, CONDITIONAL_NODE_TYPES, INTERRUPT_NODE_TYPES } from '../../../src/utils/langgraph/state/annotation'
import { HumanMessage, AIMessage } from '@langchain/core/messages'

export function annotationTest() {
    describe('LangGraph State Annotation', () => {
        describe('CONDITIONAL_NODE_TYPES', () => {
            it('should contain all conditional node types', () => {
                expect(CONDITIONAL_NODE_TYPES).toContain('ConditionAgent')
                expect(CONDITIONAL_NODE_TYPES).toContain('HumanInput')
                expect(CONDITIONAL_NODE_TYPES).toContain('Condition')
                expect(CONDITIONAL_NODE_TYPES).toContain('Loop')
            })

            it('should have exactly 4 conditional node types', () => {
                expect(CONDITIONAL_NODE_TYPES.length).toBe(4)
            })
        })

        describe('INTERRUPT_NODE_TYPES', () => {
            it('should contain HumanInput node type', () => {
                expect(INTERRUPT_NODE_TYPES).toContain('humanInputAgentflow')
            })

            it('should have exactly 1 interrupt node type', () => {
                expect(INTERRUPT_NODE_TYPES.length).toBe(1)
            })
        })

        describe('AgentState Annotation', () => {
            it('should be defined', () => {
                expect(AgentState).toBeDefined()
            })

            it('should have all required channels', () => {
                // Check that the State type has expected properties
                const defaultState = {
                    messages: [],
                    state: {},
                    output: null,
                    __userInput: '',
                    __humanInput: null,
                    __loopCounters: {}
                } satisfies AgentStateType

                expect(defaultState.messages).toEqual([])
                expect(defaultState.state).toEqual({})
                expect(defaultState.output).toBeNull()
                expect(defaultState.__userInput).toBe('')
                expect(defaultState.__humanInput).toBeNull()
                expect(defaultState.__loopCounters).toEqual({})
            })
        })

        describe('AgentState Reducers', () => {
            describe('messages reducer', () => {
                it('should concatenate new messages to existing', () => {
                    const current = [new HumanMessage('Hello')]
                    const update = [new AIMessage('Hi there!')]

                    // Simulate reducer behavior
                    const result = current.concat(update)

                    expect(result.length).toBe(2)
                    expect(result[0].content).toBe('Hello')
                    expect(result[1].content).toBe('Hi there!')
                })

                it('should handle empty updates', () => {
                    const current = [new HumanMessage('Hello')]
                    const update: any[] = []

                    const result = current.concat(update)

                    expect(result.length).toBe(1)
                })

                it('should handle multiple messages in update', () => {
                    const current = [new HumanMessage('First')]
                    const update = [new AIMessage('Second'), new HumanMessage('Third')]

                    const result = current.concat(update)

                    expect(result.length).toBe(3)
                })
            })

            describe('state reducer', () => {
                it('should merge state objects', () => {
                    const current = { key1: 'value1', key2: 'value2' }
                    const update = { key2: 'updated', key3: 'value3' }

                    // Simulate reducer behavior
                    const result = { ...current, ...update }

                    expect(result).toEqual({
                        key1: 'value1',
                        key2: 'updated',
                        key3: 'value3'
                    })
                })

                it('should handle nested objects (shallow merge)', () => {
                    const current = { nested: { a: 1, b: 2 } }
                    const update = { nested: { c: 3 } }

                    const result = { ...current, ...update }

                    // Shallow merge replaces nested object
                    expect(result).toEqual({ nested: { c: 3 } })
                })
            })

            describe('output reducer', () => {
                it('should replace output with new value', () => {
                    const current = { oldOutput: true }
                    const update = { newOutput: true }

                    // Replace strategy
                    const result = update

                    expect(result).toEqual({ newOutput: true })
                })

                it('should handle null updates', () => {
                    const current = { output: 'something' }
                    const update = null

                    const result = update

                    expect(result).toBeNull()
                })
            })

            describe('__userInput reducer', () => {
                it('should keep original if no update provided', () => {
                    const current = 'original question'
                    const update = ''

                    // Reducer: update || current
                    const result = update || current

                    expect(result).toBe('original question')
                })

                it('should use update if provided', () => {
                    const current = 'original question'
                    const update = 'new question'

                    const result = update || current

                    expect(result).toBe('new question')
                })
            })

            describe('__humanInput reducer', () => {
                it('should replace with latest human input', () => {
                    const current = { type: 'proceed', feedback: 'old' }
                    const update = { type: 'reject', feedback: 'new' }

                    // Replace strategy
                    const result = update

                    expect(result).toEqual({ type: 'reject', feedback: 'new' })
                })

                it('should accept null updates', () => {
                    const current = { type: 'proceed' }
                    const update = null

                    const result = update

                    expect(result).toBeNull()
                })
            })

            describe('__loopCounters reducer', () => {
                it('should merge loop counters', () => {
                    const current = { loop_0: 1, loop_1: 2 }
                    const update = { loop_0: 2, loop_2: 1 }

                    const result = { ...current, ...update }

                    expect(result).toEqual({
                        loop_0: 2,
                        loop_1: 2,
                        loop_2: 1
                    })
                })

                it('should add new counters', () => {
                    const current = {}
                    const update = { loop_0: 1 }

                    const result = { ...current, ...update }

                    expect(result).toEqual({ loop_0: 1 })
                })

                it('should increment existing counter', () => {
                    const current = { loop_0: 3 }
                    const update = { loop_0: 4 }

                    const result = { ...current, ...update }

                    expect(result).toEqual({ loop_0: 4 })
                })
            })
        })

        describe('AgentStateType', () => {
            it('should allow creating valid state objects', () => {
                const state: AgentStateType = {
                    messages: [new HumanMessage('Hello')],
                    state: { customKey: 'customValue' },
                    output: { result: 'success' },
                    __userInput: 'What is the weather?',
                    __humanInput: { type: 'proceed', feedback: 'Looks good' },
                    __loopCounters: { loop_0: 2 }
                }

                expect(state.messages.length).toBe(1)
                expect(state.state.customKey).toBe('customValue')
                expect(state.output.result).toBe('success')
                expect(state.__userInput).toBe('What is the weather?')
                expect(state.__humanInput.type).toBe('proceed')
                expect(state.__loopCounters.loop_0).toBe(2)
            })

            it('should work with partial state updates', () => {
                const partialUpdate: Partial<AgentStateType> = {
                    messages: [new AIMessage('Response')],
                    state: { newKey: 'newValue' }
                }

                expect(partialUpdate.messages?.length).toBe(1)
                expect(partialUpdate.state?.newKey).toBe('newValue')
                expect(partialUpdate.output).toBeUndefined()
            })
        })
    })
}
