import { describe, it, expect, vi } from 'vitest'
import { END } from '@langchain/langgraph'
import { createRoutingFunction, createLoopRoutingFunction, buildPathMap } from '../../../src/utils/langgraph/routing/conditionalRouting'
import { AgentStateType } from '../../../src/utils/langgraph/state/annotation'

// Mock the logger to avoid console output during tests
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

export function conditionalRoutingTest() {
    describe('conditionalRouting', () => {
        describe('createRoutingFunction', () => {
            const pathMap = {
                '0': 'node_true',
                '1': 'node_false',
                '2': 'node_else'
            }

            it('should route based on matchedIndex in output', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: { matchedIndex: 0 }
                }

                expect(routingFn(state)).toBe('node_true')
            })

            it('should route to second path when matchedIndex is 1', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: { matchedIndex: 1 }
                }

                expect(routingFn(state)).toBe('node_false')
            })

            it('should route based on fulfilled condition in conditions array', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: {
                        conditions: [
                            { type: 'condition1', isFulfilled: false },
                            { type: 'condition2', isFulfilled: true },
                            { type: 'else', isFulfilled: false }
                        ]
                    }
                }

                expect(routingFn(state)).toBe('node_false')
            })

            it('should route to last path (else) when no condition is fulfilled', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: {
                        conditions: [
                            { type: 'condition1', isFulfilled: false },
                            { type: 'condition2', isFulfilled: false }
                        ]
                    }
                }

                // When matchedIndex is -1 (none found), it uses the last path index
                expect(routingFn(state)).toBe('node_else')
            })

            it('should handle empty output and fallback to else', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: {}
                }

                expect(routingFn(state)).toBe('node_else')
            })

            it('should handle undefined output and fallback to else', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: undefined
                }

                expect(routingFn(state)).toBe('node_else')
            })

            it('should fallback to first target if calculated index has no target', () => {
                const limitedPathMap = {
                    '0': 'only_node'
                }
                const routingFn = createRoutingFunction(limitedPathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: { matchedIndex: 5 } // Index doesn't exist
                }

                // Should fallback to first available target
                expect(routingFn(state)).toBe('only_node')
            })

            it('should prioritize matchedIndex over conditions array', () => {
                const routingFn = createRoutingFunction(pathMap, 'condition_0')

                const state: AgentStateType = {
                    messages: [],
                    state: {},
                    output: {
                        matchedIndex: 0,
                        conditions: [
                            { type: 'condition1', isFulfilled: false },
                            { type: 'condition2', isFulfilled: true } // This would give index 1
                        ]
                    }
                }

                // matchedIndex should be used, not conditions
                expect(routingFn(state)).toBe('node_true')
            })
        })

        describe('createLoopRoutingFunction', () => {
            const defaultTarget = 'default_node'

            it('should route to target nodeID from output', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0', maxLoopCount: 5 },
                    __loopCounters: { loop_0: 1 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe('agent_0')
            })

            it('should route to END when max loop count reached', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0', maxLoopCount: 3 },
                    __loopCounters: { loop_0: 3 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe(END)
            })

            it('should route to END when loop count exceeds max', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0', maxLoopCount: 5 },
                    __loopCounters: { loop_0: 10 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe(END)
            })

            it('should use default maxLoopCount of 5 when not specified', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                // At count 5, should route to END (default max is 5)
                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0' }, // No maxLoopCount
                    __loopCounters: { loop_0: 5 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe(END)
            })

            it('should continue loop when count is below max', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0', maxLoopCount: 10 },
                    __loopCounters: { loop_0: 5 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe('agent_0')
            })

            it('should handle missing __loopCounters (first iteration)', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'agent_0', maxLoopCount: 5 }
                    // No __loopCounters
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe('agent_0')
            })

            it('should fallback to defaultTarget when no nodeID in output', () => {
                const routingFn = createLoopRoutingFunction('loop_0', defaultTarget)

                const state = {
                    messages: [],
                    state: {},
                    output: { maxLoopCount: 5 }, // No nodeID
                    __loopCounters: { loop_0: 1 }
                } as unknown as AgentStateType

                expect(routingFn(state)).toBe(defaultTarget)
            })

            it('should handle different loop node IDs independently', () => {
                const routingFn1 = createLoopRoutingFunction('loop_0', 'default_0')
                const routingFn2 = createLoopRoutingFunction('loop_1', 'default_1')

                const state = {
                    messages: [],
                    state: {},
                    output: { nodeID: 'target_node', maxLoopCount: 3 },
                    __loopCounters: {
                        loop_0: 5, // This loop should END
                        loop_1: 1 // This loop should continue
                    }
                } as unknown as AgentStateType

                expect(routingFn1(state)).toBe(END) // loop_0 exceeded max
                expect(routingFn2(state)).toBe('target_node') // loop_1 still running
            })
        })

        describe('buildPathMap', () => {
            it('should extract output index from sourceHandle', () => {
                const edges = [
                    { sourceHandle: 'condition_0-output-0', target: 'node_a' },
                    { sourceHandle: 'condition_0-output-1', target: 'node_b' },
                    { sourceHandle: 'condition_0-output-2', target: 'node_c' }
                ]

                const pathMap = buildPathMap(edges)

                expect(pathMap).toEqual({
                    '0': 'node_a',
                    '1': 'node_b',
                    '2': 'node_c'
                })
            })

            it('should handle edges without sourceHandle (default to 0)', () => {
                const edges = [{ target: 'node_a' }, { target: 'node_b' }]

                const pathMap = buildPathMap(edges)

                // Both would map to '0' since no sourceHandle
                expect(pathMap['0']).toBeDefined()
            })

            it('should handle empty edges array', () => {
                const pathMap = buildPathMap([])

                expect(pathMap).toEqual({})
            })

            it('should handle conditionAgent node naming convention', () => {
                const edges = [
                    { sourceHandle: 'conditionAgentAgentflow_0-output-0', target: 'llm_0' },
                    { sourceHandle: 'conditionAgentAgentflow_0-output-1', target: 'llm_1' }
                ]

                const pathMap = buildPathMap(edges)

                expect(pathMap).toEqual({
                    '0': 'llm_0',
                    '1': 'llm_1'
                })
            })

            it('should handle Agentflow node naming convention', () => {
                const edges = [
                    { sourceHandle: 'conditionAgentflow_0-output-0', target: 'agent_0' },
                    { sourceHandle: 'conditionAgentflow_0-output-1', target: 'agent_1' },
                    { sourceHandle: 'conditionAgentflow_0-output-2', target: 'end_0' }
                ]

                const pathMap = buildPathMap(edges)

                expect(pathMap).toEqual({
                    '0': 'agent_0',
                    '1': 'agent_1',
                    '2': 'end_0'
                })
            })

            it('should handle HumanInput proceed/reject outputs', () => {
                const edges = [
                    { sourceHandle: 'humanInput_0-output-0', target: 'proceed_path' },
                    { sourceHandle: 'humanInput_0-output-1', target: 'reject_path' }
                ]

                const pathMap = buildPathMap(edges)

                expect(pathMap).toEqual({
                    '0': 'proceed_path',
                    '1': 'reject_path'
                })
            })
        })
    })
}
