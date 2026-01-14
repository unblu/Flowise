import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getStartNodeConfig,
    parseStartStateOverride,
    loadPreviousStateFromCheckpoint,
    buildInitialState
} from '../../../src/utils/langgraph/state/statePersistence'

export function statePersistenceTest() {
describe('statePersistence', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    describe('getStartNodeConfig', () => {
        it('should detect startPersistState=true from startAgentflow node', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'start_0',
                        data: {
                            name: 'startAgentflow',
                            inputs: { startPersistState: true }
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: true })
        })

        it('should detect startPersistState=true from unbluBotStartAgentflow node', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'start_0',
                        data: {
                            name: 'unbluBotStartAgentflow',
                            inputs: { startPersistState: true }
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: true })
        })

        it('should return false when startPersistState is not set', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'start_0',
                        data: {
                            name: 'startAgentflow',
                            inputs: {}
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should return false when startPersistState is explicitly false', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'start_0',
                        data: {
                            name: 'startAgentflow',
                            inputs: { startPersistState: false }
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should return false when no start node is found', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'agent_0',
                        data: {
                            name: 'agentNode',
                            inputs: {}
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should return false when nodes array is empty', () => {
            const flowData = { nodes: [], edges: [] }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should handle node with missing inputs property', () => {
            const flowData = {
                nodes: [
                    {
                        id: 'start_0',
                        data: {
                            name: 'startAgentflow'
                        }
                    }
                ],
                edges: []
            }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })
    })

    describe('parseStartStateOverride', () => {
        it('should parse array format [{"key": "x", "value": "y"}]', () => {
            const overrideConfig = {
                startState: [
                    { key: 'name', value: 'Max' },
                    { key: 'locale', value: 'de-CH' }
                ]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({
                name: 'Max',
                locale: 'de-CH'
            })
        })

        it('should parse object format {"x": "y"}', () => {
            const overrideConfig = {
                startState: { name: 'Max', locale: 'de-CH' }
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({
                name: 'Max',
                locale: 'de-CH'
            })
        })

        it('should return empty object when overrideConfig is undefined', () => {
            expect(parseStartStateOverride(undefined)).toEqual({})
        })

        it('should return empty object when overrideConfig is empty', () => {
            expect(parseStartStateOverride({})).toEqual({})
        })

        it('should return empty object when startState is not present', () => {
            expect(parseStartStateOverride({ other: 'value' })).toEqual({})
        })

        it('should ignore array items without key', () => {
            const overrideConfig = {
                startState: [
                    { key: 'valid', value: 'yes' },
                    { value: 'noKey' }
                ]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ valid: 'yes' })
        })

        it('should ignore array items with undefined value', () => {
            const overrideConfig = {
                startState: [
                    { key: 'valid', value: 'yes' },
                    { key: 'withUndefined', value: undefined }
                ]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ valid: 'yes' })
        })

        it('should ignore empty array items', () => {
            const overrideConfig = {
                startState: [{ key: 'valid', value: 'yes' }, {}]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ valid: 'yes' })
        })

        it('should handle value=null correctly (null is a valid value)', () => {
            const overrideConfig = {
                startState: [{ key: 'nullVal', value: null }]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ nullVal: null })
        })

        it('should handle value=0 correctly (0 is a valid value)', () => {
            const overrideConfig = {
                startState: [{ key: 'zeroVal', value: 0 }]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ zeroVal: 0 })
        })

        it('should handle value="" correctly (empty string is a valid value)', () => {
            const overrideConfig = {
                startState: [{ key: 'emptyStr', value: '' }]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ emptyStr: '' })
        })

        it('should handle value=false correctly (false is a valid value)', () => {
            const overrideConfig = {
                startState: [{ key: 'boolFalse', value: false }]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ boolFalse: false })
        })

        it('should handle nested objects in object format', () => {
            const overrideConfig = {
                startState: {
                    user: { name: 'Max', age: 30 },
                    settings: { theme: 'dark' }
                }
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({
                user: { name: 'Max', age: 30 },
                settings: { theme: 'dark' }
            })
        })

        it('should return empty object when startState is null', () => {
            const overrideConfig = { startState: null }
            expect(parseStartStateOverride(overrideConfig)).toEqual({})
        })

        it('should return empty object when startState is a primitive', () => {
            expect(parseStartStateOverride({ startState: 'string' })).toEqual({})
            expect(parseStartStateOverride({ startState: 123 })).toEqual({})
            expect(parseStartStateOverride({ startState: true })).toEqual({})
        })
    })

    describe('loadPreviousStateFromCheckpoint', () => {
        it('should return state from checkpoint when available', async () => {
            const mockGraph = {
                getState: vi.fn().mockResolvedValue({
                    values: { state: { counter: 5, user: 'Max' } }
                })
            }
            const config = { configurable: { thread_id: 'test-thread' } }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, config)

            expect(result).toEqual({ counter: 5, user: 'Max' })
            expect(mockGraph.getState).toHaveBeenCalledWith(config)
        })

        it('should return empty object when getState throws an error', async () => {
            const mockGraph = {
                getState: vi.fn().mockRejectedValue(new Error('No checkpoint'))
            }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, {})

            expect(result).toEqual({})
        })

        it('should return empty object when checkpoint has no state', async () => {
            const mockGraph = {
                getState: vi.fn().mockResolvedValue({ values: {} })
            }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, {})

            expect(result).toEqual({})
        })

        it('should return empty object when values is undefined', async () => {
            const mockGraph = {
                getState: vi.fn().mockResolvedValue({})
            }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, {})

            expect(result).toEqual({})
        })

        it('should return empty object when getState returns null', async () => {
            const mockGraph = {
                getState: vi.fn().mockResolvedValue(null)
            }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, {})

            expect(result).toEqual({})
        })

        it('should return empty object when state in values is null', async () => {
            const mockGraph = {
                getState: vi.fn().mockResolvedValue({ values: { state: null } })
            }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, {})

            expect(result).toEqual({})
        })
    })

    describe('buildInitialState', () => {
        it('should merge override over previous state', () => {
            const previousState = { a: 1, b: 2, c: 3 }
            const overrideConfig = { startState: { b: 'new', d: 4 } }

            const result = buildInitialState(previousState, overrideConfig)

            expect(result).toEqual({ a: 1, b: 'new', c: 3, d: 4 })
        })

        it('should return previous state when no override is provided', () => {
            const previousState = { a: 1, b: 2 }

            expect(buildInitialState(previousState, undefined)).toEqual({ a: 1, b: 2 })
            expect(buildInitialState(previousState, {})).toEqual({ a: 1, b: 2 })
        })

        it('should return override when no previous state', () => {
            const overrideConfig = { startState: { x: 'y' } }

            expect(buildInitialState({}, overrideConfig)).toEqual({ x: 'y' })
        })

        it('should return empty object when both are empty', () => {
            expect(buildInitialState({}, {})).toEqual({})
            expect(buildInitialState({}, undefined)).toEqual({})
        })

        it('should handle array format override', () => {
            const previousState = { existing: 'value' }
            const overrideConfig = {
                startState: [
                    { key: 'new', value: 'item' },
                    { key: 'existing', value: 'overwritten' }
                ]
            }

            const result = buildInitialState(previousState, overrideConfig)

            expect(result).toEqual({
                existing: 'overwritten',
                new: 'item'
            })
        })

        it('should preserve nested objects from previous state', () => {
            const previousState = {
                user: { name: 'Max', settings: { theme: 'light' } },
                count: 5
            }
            const overrideConfig = { startState: { count: 10 } }

            const result = buildInitialState(previousState, overrideConfig)

            expect(result).toEqual({
                user: { name: 'Max', settings: { theme: 'light' } },
                count: 10
            })
        })

        it('should override nested objects completely (shallow merge)', () => {
            const previousState = {
                user: { name: 'Max', age: 30 }
            }
            const overrideConfig = {
                startState: { user: { name: 'Anna' } }
            }

            const result = buildInitialState(previousState, overrideConfig)

            // Note: This is a shallow merge, so the entire user object is replaced
            expect(result).toEqual({
                user: { name: 'Anna' }
            })
        })
    })
})
}
