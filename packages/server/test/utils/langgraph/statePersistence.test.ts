import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    getStartNodeConfig,
    parseStartStateOverride,
    loadPreviousStateFromCheckpoint,
    buildInitialState
} from '../../../src/utils/langgraph/state/statePersistence'

function createFlowData(nodeName: string, inputs?: Record<string, unknown>) {
    return {
        nodes: [{ id: 'start_0', data: { name: nodeName, inputs } }],
        edges: []
    }
}

function createMockGraph(getStateResult: unknown) {
    return { getState: vi.fn().mockResolvedValue(getStateResult) }
}

export function statePersistenceTest() {
describe('statePersistence', () => {
    beforeEach(() => {
        vi.clearAllMocks()
    })

    describe('getStartNodeConfig', () => {
        it.each([
            ['startAgentflow', { startPersistState: true }, { startPersistState: true }],
            ['unbluBotStartAgentflow', { startPersistState: true }, { startPersistState: true }],
            ['startAgentflow', {}, { startPersistState: false }],
            ['startAgentflow', { startPersistState: false }, { startPersistState: false }]
        ])('should handle %s node with inputs %o', (nodeName, inputs, expected) => {
            const flowData = createFlowData(nodeName, inputs)
            expect(getStartNodeConfig(flowData as any)).toEqual(expected)
        })

        it('should return false when no start node is found', () => {
            const flowData = createFlowData('agentNode', {})
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should return false when nodes array is empty', () => {
            const flowData = { nodes: [], edges: [] }
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })

        it('should handle node with missing inputs property', () => {
            const flowData = createFlowData('startAgentflow', undefined)
            expect(getStartNodeConfig(flowData as any)).toEqual({ startPersistState: false })
        })
    })

    describe('parseStartStateOverride', () => {
        it('should parse array format', () => {
            const overrideConfig = {
                startState: [
                    { key: 'name', value: 'Max' },
                    { key: 'locale', value: 'de-CH' }
                ]
            }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ name: 'Max', locale: 'de-CH' })
        })

        it('should parse object format', () => {
            const overrideConfig = { startState: { name: 'Max', locale: 'de-CH' } }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ name: 'Max', locale: 'de-CH' })
        })

        it.each([
            ['undefined', undefined],
            ['empty object', {}],
            ['missing startState', { other: 'value' }],
            ['null startState', { startState: null }],
            ['string startState', { startState: 'string' }],
            ['number startState', { startState: 123 }],
            ['boolean startState', { startState: true }]
        ])('should return empty object when overrideConfig is %s', (_desc, input) => {
            expect(parseStartStateOverride(input)).toEqual({})
        })

        it.each([
            ['items without key', [{ key: 'valid', value: 'yes' }, { value: 'noKey' }]],
            ['items with undefined value', [{ key: 'valid', value: 'yes' }, { key: 'withUndefined', value: undefined }]],
            ['empty array items', [{ key: 'valid', value: 'yes' }, {}]],
            ['items with null value (LangGraph serialization issue)', [{ key: 'nullVal', value: null }, { key: 'valid', value: 'yes' }]]
        ])('should ignore array %s', (_desc, startState) => {
            expect(parseStartStateOverride({ startState })).toEqual({ valid: 'yes' })
        })

        it('should filter out null values in object format', () => {
            const overrideConfig = { startState: { nullKey: null, validKey: 'validValue', anotherNull: null } }
            expect(parseStartStateOverride(overrideConfig)).toEqual({ validKey: 'validValue' })
        })

        it('should handle real-world Unblu payload with many null values', () => {
            const overrideConfig = {
                startState: {
                    conversation_state: 'ONBOARDING',
                    conversation_locale: 'en',
                    conversation_assigneePersonId: null,
                    conversation_contextPerson_email: null,
                    conversation_assigneePerson_id: null,
                    counterpartPerson_type: 'VISITOR',
                    counterpartPerson_email: null
                }
            }
            const result = parseStartStateOverride(overrideConfig)
            expect(result).toEqual({
                conversation_state: 'ONBOARDING',
                conversation_locale: 'en',
                counterpartPerson_type: 'VISITOR'
            })
            expect(result).not.toHaveProperty('conversation_assigneePersonId')
            expect(result).not.toHaveProperty('conversation_contextPerson_email')
        })

        it.each([
            ['0', 0, { zeroVal: 0 }],
            ['empty string', '', { emptyStr: '' }],
            ['false', false, { boolFalse: false }]
        ])('should handle value=%s correctly (falsy but valid)', (_desc, value, expected) => {
            const key = Object.keys(expected)[0]
            expect(parseStartStateOverride({ startState: [{ key, value }] })).toEqual(expected)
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
    })

    describe('loadPreviousStateFromCheckpoint', () => {
        it('should return state from checkpoint when available', async () => {
            const mockGraph = createMockGraph({ values: { state: { counter: 5, user: 'Max' } } })
            const config = { configurable: { thread_id: 'test-thread' } }

            const result = await loadPreviousStateFromCheckpoint(mockGraph, config)

            expect(result).toEqual({ counter: 5, user: 'Max' })
            expect(mockGraph.getState).toHaveBeenCalledWith(config)
        })

        it('should return empty object when getState throws an error', async () => {
            const mockGraph = { getState: vi.fn().mockRejectedValue(new Error('No checkpoint')) }
            expect(await loadPreviousStateFromCheckpoint(mockGraph, {})).toEqual({})
        })

        it.each([
            ['checkpoint has no state', { values: {} }],
            ['values is undefined', {}],
            ['getState returns null', null],
            ['state in values is null', { values: { state: null } }]
        ])('should return empty object when %s', async (_desc, getStateResult) => {
            const mockGraph = createMockGraph(getStateResult)
            expect(await loadPreviousStateFromCheckpoint(mockGraph, {})).toEqual({})
        })
    })

    describe('buildInitialState', () => {
        it('should merge override over previous state', () => {
            const result = buildInitialState({ a: 1, b: 2, c: 3 }, { startState: { b: 'new', d: 4 } })
            expect(result).toEqual({ a: 1, b: 'new', c: 3, d: 4 })
        })

        it('should return previous state when no override is provided', () => {
            const previousState = { a: 1, b: 2 }
            expect(buildInitialState(previousState, undefined)).toEqual({ a: 1, b: 2 })
            expect(buildInitialState(previousState, {})).toEqual({ a: 1, b: 2 })
        })

        it('should return override when no previous state', () => {
            expect(buildInitialState({}, { startState: { x: 'y' } })).toEqual({ x: 'y' })
        })

        it('should return empty object when both are empty', () => {
            expect(buildInitialState({}, {})).toEqual({})
            expect(buildInitialState({}, undefined)).toEqual({})
        })

        it('should handle array format override', () => {
            const overrideConfig = {
                startState: [
                    { key: 'new', value: 'item' },
                    { key: 'existing', value: 'overwritten' }
                ]
            }
            expect(buildInitialState({ existing: 'value' }, overrideConfig)).toEqual({
                existing: 'overwritten',
                new: 'item'
            })
        })

        it('should preserve nested objects from previous state', () => {
            const previousState = { user: { name: 'Max', settings: { theme: 'light' } }, count: 5 }
            const result = buildInitialState(previousState, { startState: { count: 10 } })
            expect(result).toEqual({
                user: { name: 'Max', settings: { theme: 'light' } },
                count: 10
            })
        })

        it('should override nested objects completely (shallow merge)', () => {
            const result = buildInitialState(
                { user: { name: 'Max', age: 30 } },
                { startState: { user: { name: 'Anna' } } }
            )
            expect(result).toEqual({ user: { name: 'Anna' } })
        })
    })
})
}
