import { getPhoenixTracer, tryJsonStringify, elapsed } from './handler'
import { vi, describe, it, expect, beforeEach } from 'vitest'

vi.mock('@opentelemetry/exporter-trace-otlp-proto', () => {
    return {
        OTLPTraceExporter: vi.fn().mockImplementation((args) => {
            return { args }
        })
    }
})

import { OTLPTraceExporter as ProtoOTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto'
import { Run } from '@langchain/core/tracers/base'

describe('handler', () => {
describe('URL Handling For Phoenix Tracer', () => {
    const apiKey = 'test-api-key'
    const projectName = 'test-project-name'

    const makeOptions = (baseUrl: string) => ({
        baseUrl,
        apiKey,
        projectName,
        enableCallback: false
    })

    beforeEach(() => {
        vi.clearAllMocks()
    })

    const cases: [string, string][] = [
        ['http://localhost:6006', 'http://localhost:6006/v1/traces'],
        ['http://localhost:6006/v1/traces', 'http://localhost:6006/v1/traces'],
        ['https://app.phoenix.arize.com', 'https://app.phoenix.arize.com/v1/traces'],
        ['https://app.phoenix.arize.com/v1/traces', 'https://app.phoenix.arize.com/v1/traces'],
        ['https://app.phoenix.arize.com/s/my-space', 'https://app.phoenix.arize.com/s/my-space/v1/traces'],
        ['https://app.phoenix.arize.com/s/my-space/v1/traces', 'https://app.phoenix.arize.com/s/my-space/v1/traces'],
        ['https://my-phoenix.com/my-slug', 'https://my-phoenix.com/my-slug/v1/traces'],
        ['https://my-phoenix.com/my-slug/v1/traces', 'https://my-phoenix.com/my-slug/v1/traces']
    ]

    it.each(cases)('baseUrl %s - exporterUrl %s', (input, expected) => {
        getPhoenixTracer(makeOptions(input))
        expect(ProtoOTLPTraceExporter).toHaveBeenCalledWith(
            expect.objectContaining({
                url: expected,
                headers: expect.objectContaining({
                    api_key: apiKey,
                    authorization: `Bearer ${apiKey}`
                })
            })
        )
    })
})

describe('tryJsonStringify', () => {
    it('should stringify simple objects', () => {
        const obj = { name: 'test', value: 123 }
        const result = tryJsonStringify(obj, 'fallback')
        expect(result).toContain('"name"')
        expect(result).toContain('"test"')
        expect(result).toContain('"value"')
        expect(result).toContain('123')
    })

    it('should stringify arrays', () => {
        const arr = [1, 2, 3, 'test']
        const result = tryJsonStringify(arr, 'fallback')
        expect(result).toBe('[\n  1,\n  2,\n  3,\n  "test"\n]')
    })

    it('should stringify nested objects', () => {
        const obj = { user: { name: 'John', age: 30 } }
        const result = tryJsonStringify(obj, 'fallback')
        expect(result).toContain('"user"')
        expect(result).toContain('"name"')
        expect(result).toContain('"John"')
    })

    it('should handle null', () => {
        const result = tryJsonStringify(null, 'fallback')
        expect(result).toBe('null')
    })

    it('should handle undefined', () => {
        const result = tryJsonStringify(undefined, 'fallback')
        // JSON.stringify(undefined) returns undefined, not a string
        expect(result).toBeUndefined()
    })

    it('should handle primitive values', () => {
        expect(tryJsonStringify('string', 'fallback')).toBe('"string"')
        expect(tryJsonStringify(123, 'fallback')).toBe('123')
        expect(tryJsonStringify(true, 'fallback')).toBe('true')
        expect(tryJsonStringify(false, 'fallback')).toBe('false')
    })

    it('should return fallback for circular references', () => {
        const obj: any = { name: 'test' }
        obj.self = obj // Create circular reference
        const result = tryJsonStringify(obj, 'fallback')
        expect(result).toBe('fallback')
    })

    it('should handle empty objects', () => {
        const result = tryJsonStringify({}, 'fallback')
        expect(result).toBe('{}')
    })

    it('should handle empty arrays', () => {
        const result = tryJsonStringify([], 'fallback')
        expect(result).toBe('[]')
    })

    it('should format with indentation', () => {
        const obj = { a: 1, b: 2 }
        const result = tryJsonStringify(obj, 'fallback')
        // Check that it's formatted with newlines (not compact)
        expect(result).toContain('\n')
    })
})

describe('elapsed', () => {
    it('should format milliseconds for durations under 1 second', () => {
        const run = {
            start_time: 1000,
            end_time: 1500
        } as Run
        expect(elapsed(run)).toBe('500ms')
    })

    it('should format milliseconds for very short durations', () => {
        const run = {
            start_time: 1000,
            end_time: 1001
        } as Run
        expect(elapsed(run)).toBe('1ms')
    })

    it('should format seconds for durations over 1 second', () => {
        const run = {
            start_time: 1000,
            end_time: 3500
        } as Run
        expect(elapsed(run)).toBe('2.50s')
    })

    it('should format seconds with 2 decimal places', () => {
        const run = {
            start_time: 0,
            end_time: 1234
        } as Run
        expect(elapsed(run)).toBe('1.23s')
    })

    it('should handle exact 1 second', () => {
        const run = {
            start_time: 0,
            end_time: 1000
        } as Run
        expect(elapsed(run)).toBe('1.00s')
    })

    it('should handle long durations', () => {
        const run = {
            start_time: 0,
            end_time: 60000 // 1 minute
        } as Run
        expect(elapsed(run)).toBe('60.00s')
    })

    it('should return empty string when end_time is missing', () => {
        const run = {
            start_time: 1000
        } as Run
        expect(elapsed(run)).toBe('')
    })

    it('should return empty string when end_time is null', () => {
        const run = {
            start_time: 1000,
            end_time: null as any
        } as Run
        expect(elapsed(run)).toBe('')
    })

    it('should return empty string when end_time is undefined', () => {
        const run = {
            start_time: 1000,
            end_time: undefined as any
        } as Run
        expect(elapsed(run)).toBe('')
    })

    it('should handle zero duration', () => {
        const run = {
            start_time: 1000,
            end_time: 1000
        } as Run
        expect(elapsed(run)).toBe('0ms')
    })

    it('should handle 999ms (edge case before seconds)', () => {
        const run = {
            start_time: 0,
            end_time: 999
        } as Run
        expect(elapsed(run)).toBe('999ms')
    })

    it('should handle 1001ms (edge case after seconds threshold)', () => {
        const run = {
            start_time: 0,
            end_time: 1001
        } as Run
        expect(elapsed(run)).toBe('1.00s')
    })
})
})
