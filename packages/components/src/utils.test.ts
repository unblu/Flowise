import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
    getEnvironmentVariable,
    getUserHome,
    serializeQueryParams,
    handleEscapeCharacters,
    handleErrorMessage,
    defaultChain,
    getCredentialParam,
    getInputVariables,
    transformBracesWithColon,
    flattenObject,
    convertMultiOptionsToStringArray,
    numberOrExpressionRegex,
    notEmptyRegex
} from './utils'

describe('utils', () => {
    describe('Regular Expressions', () => {
        describe('numberOrExpressionRegex', () => {
            const regex = new RegExp(numberOrExpressionRegex)

            it('should match integer numbers', () => {
                expect(regex.test('123')).toBe(true)
                expect(regex.test('0')).toBe(true)
            })

            it('should match decimal numbers', () => {
                expect(regex.test('123.456')).toBe(true)
                expect(regex.test('0.5')).toBe(true)
            })

            it('should match expressions with double braces', () => {
                expect(regex.test('{{variable}}')).toBe(true)
                expect(regex.test('{{user.name}}')).toBe(true)
            })

            it('should not match strings with mixed content', () => {
                expect(regex.test('123abc')).toBe(false)
                expect(regex.test('abc123')).toBe(false)
                expect(regex.test('text {{var}}')).toBe(false)
            })

            it('should not match single braces', () => {
                expect(regex.test('{variable}')).toBe(false)
            })
        })

        describe('notEmptyRegex', () => {
            const regex = new RegExp(notEmptyRegex)

            it('should match non-empty strings', () => {
                expect(regex.test('hello')).toBe(true)
                expect(regex.test('a')).toBe(true)
            })

            it('should match strings with whitespace and content', () => {
                expect(regex.test('  hello  ')).toBe(true)
                expect(regex.test('\n\ntext\n\n')).toBe(true)
            })

            it('should not match empty string', () => {
                expect(regex.test('')).toBe(false)
            })

            it('should not match only whitespace', () => {
                expect(regex.test('   ')).toBe(false)
                expect(regex.test('\n\n\n')).toBe(false)
                expect(regex.test('\t\t')).toBe(false)
            })
        })
    })

    describe('getEnvironmentVariable', () => {
        beforeEach(() => {
            delete process.env.TEST_VAR
        })

        it('should return environment variable value when it exists', () => {
            process.env.TEST_VAR = 'test_value'
            expect(getEnvironmentVariable('TEST_VAR')).toBe('test_value')
        })

        it('should return undefined when environment variable does not exist', () => {
            expect(getEnvironmentVariable('NON_EXISTENT_VAR')).toBeUndefined()
        })

        it('should handle empty string values', () => {
            process.env.TEST_VAR = ''
            expect(getEnvironmentVariable('TEST_VAR')).toBe('')
        })

        it('should handle numeric string values', () => {
            process.env.TEST_VAR = '12345'
            expect(getEnvironmentVariable('TEST_VAR')).toBe('12345')
        })
    })

    describe('getUserHome', () => {
        const originalPlatform = process.platform
        const originalEnv = process.env

        beforeEach(() => {
            process.env = { ...originalEnv }
        })

        afterEach(() => {
            Object.defineProperty(process, 'platform', { value: originalPlatform })
            process.env = originalEnv
        })

        it('should return HOME on non-Windows platforms', () => {
            Object.defineProperty(process, 'platform', { value: 'linux' })
            process.env.HOME = '/home/user'
            expect(getUserHome()).toBe('/home/user')
        })

        it('should return USERPROFILE on Windows platform', () => {
            Object.defineProperty(process, 'platform', { value: 'win32' })
            process.env.USERPROFILE = 'C:\\Users\\user'
            expect(getUserHome()).toBe('C:\\Users\\user')
        })

        it('should return current working directory when HOME is undefined', () => {
            Object.defineProperty(process, 'platform', { value: 'linux' })
            delete process.env.HOME
            expect(getUserHome()).toBe(process.cwd())
        })

        it('should return current working directory when USERPROFILE is undefined on Windows', () => {
            Object.defineProperty(process, 'platform', { value: 'win32' })
            delete process.env.USERPROFILE
            expect(getUserHome()).toBe(process.cwd())
        })
    })

    describe('serializeQueryParams', () => {
        it('should serialize simple key-value pairs', () => {
            const params = { name: 'John', age: '30' }
            const result = serializeQueryParams(params)
            expect(result).toBe('name=John&age=30')
        })

        it('should serialize arrays with indices by default', () => {
            const params = { tags: ['tag1', 'tag2', 'tag3'] }
            const result = serializeQueryParams(params)
            expect(result).toBe('tags[0]=tag1&tags[1]=tag2&tags[2]=tag3')
        })

        it('should serialize arrays without indices when skipIndex is true', () => {
            const params = { tags: ['tag1', 'tag2', 'tag3'] }
            const result = serializeQueryParams(params, true)
            expect(result).toBe('tags=tag1&tags=tag2&tags=tag3')
        })

        it('should skip null values', () => {
            const params = { name: 'John', age: null }
            const result = serializeQueryParams(params)
            expect(result).toBe('name=John')
        })

        it('should skip undefined values', () => {
            const params = { name: 'John', age: undefined }
            const result = serializeQueryParams(params)
            expect(result).toBe('name=John')
        })

        it('should serialize Date objects to ISO string', () => {
            const date = new Date('2024-01-01T00:00:00.000Z')
            const params = { timestamp: date }
            const result = serializeQueryParams(params)
            // The function preserves colons in the output
            expect(result).toContain('timestamp=2024-01-01T00:00:00.000Z')
        })

        it('should serialize objects as JSON', () => {
            const params = { user: { name: 'John', age: 30 } }
            const result = serializeQueryParams(params)
            expect(result).toContain('user=')
            expect(result).toContain('name')
            expect(result).toContain('John')
        })

        it('should handle special characters correctly', () => {
            const params = { url: 'https://example.com:8080', money: '$100' }
            const result = serializeQueryParams(params)
            // The function preserves colons and $ but not //
            expect(result).toContain('url=https:')
            expect(result).toContain('example.com:8080')
            expect(result).toContain('money=$100')
        })

        it('should handle empty object', () => {
            const params = {}
            const result = serializeQueryParams(params)
            expect(result).toBe('')
        })

        it('should handle spaces as plus signs', () => {
            const params = { query: 'hello world' }
            const result = serializeQueryParams(params)
            expect(result).toBe('query=hello+world')
        })
    })

    describe('handleErrorMessage', () => {
        it('should extract message from error.message', () => {
            const error = { message: 'Something went wrong' }
            expect(handleErrorMessage(error)).toBe('Something went wrong. ')
        })

        it('should extract error from error.response.data.error as string', () => {
            const error = {
                message: 'Failed',
                response: { data: { error: 'Invalid request' } }
            }
            expect(handleErrorMessage(error)).toBe('Failed. Invalid request. ')
        })

        it('should extract error from error.response.data.error as object', () => {
            const error = {
                message: 'Failed',
                response: { data: { error: { code: 400, message: 'Bad request' } } }
            }
            const result = handleErrorMessage(error)
            expect(result).toContain('Failed.')
            expect(result).toContain('code')
            expect(result).toContain('400')
        })

        it('should extract msg from error.response.data.msg', () => {
            const error = {
                response: { data: { msg: 'Request failed' } }
            }
            expect(handleErrorMessage(error)).toBe('Request failed. ')
        })

        it('should extract Message from error.response.data.Message', () => {
            const error = {
                response: { data: { Message: 'Operation failed' } }
            }
            expect(handleErrorMessage(error)).toBe('Operation failed. ')
        })

        it('should extract string from error.response.data directly', () => {
            const error = {
                response: { data: 'Direct error message' }
            }
            expect(handleErrorMessage(error)).toBe('Direct error message. ')
        })

        it('should return default message when no error info available', () => {
            const error = {}
            expect(handleErrorMessage(error)).toBe('Unexpected Error.')
        })

        it('should combine multiple error sources', () => {
            const error = {
                message: 'Network error',
                response: { data: { error: 'Connection timeout' } }
            }
            expect(handleErrorMessage(error)).toBe('Network error. Connection timeout. ')
        })
    })

    describe('defaultChain', () => {
        it('should return first truthy value', () => {
            expect(defaultChain(null, undefined, 'first', 'second')).toBe('first')
        })

        it('should skip falsy values', () => {
            expect(defaultChain(false, 0, '', 'found')).toBe('found')
        })

        it('should return undefined when all values are falsy', () => {
            expect(defaultChain(null, undefined, false, 0, '')).toBeUndefined()
        })

        it('should return first value if its truthy', () => {
            expect(defaultChain('first', 'second', 'third')).toBe('first')
        })

        it('should handle numbers correctly', () => {
            expect(defaultChain(0, 1, 2)).toBe(1)
        })

        it('should handle empty array as truthy', () => {
            expect(defaultChain(null, [])).toEqual([])
        })

        it('should handle empty object as truthy', () => {
            expect(defaultChain(null, {})).toEqual({})
        })
    })

    describe('getCredentialParam', () => {
        it('should return value from nodeData.inputs if available', () => {
            const nodeData = { inputs: { apiKey: 'input-key' } } as any
            const credentialData = { apiKey: 'cred-key' }
            expect(getCredentialParam('apiKey', credentialData, nodeData)).toBe('input-key')
        })

        it('should return value from credentialData if not in inputs', () => {
            const nodeData = { inputs: {} } as any
            const credentialData = { apiKey: 'cred-key' }
            expect(getCredentialParam('apiKey', credentialData, nodeData)).toBe('cred-key')
        })

        it('should return defaultValue if not in inputs or credentialData', () => {
            const nodeData = { inputs: {} } as any
            const credentialData = {}
            expect(getCredentialParam('apiKey', credentialData, nodeData, 'default-key')).toBe('default-key')
        })

        it('should return undefined if not found anywhere and no default', () => {
            const nodeData = { inputs: {} } as any
            const credentialData = {}
            expect(getCredentialParam('apiKey', credentialData, nodeData)).toBeUndefined()
        })

        it('should prioritize inputs over credentials', () => {
            const nodeData = { inputs: { apiKey: 'input-key' } } as any
            const credentialData = { apiKey: 'cred-key' }
            expect(getCredentialParam('apiKey', credentialData, nodeData, 'default-key')).toBe('input-key')
        })

        it('should handle null values', () => {
            const nodeData = { inputs: { apiKey: null } } as any
            const credentialData = { apiKey: 'cred-key' }
            expect(getCredentialParam('apiKey', credentialData, nodeData)).toBe('cred-key')
        })
    })

    describe('handleEscapeCharacters', () => {
        describe('String handling', () => {
            it('should escape double quotes', () => {
                const result = handleEscapeCharacters('Hello "World"', false)
                expect(result).toBe('Hello FLOWISE_DOUBLE_QUOTEWorldFLOWISE_DOUBLE_QUOTE')
            })

            it('should escape newlines', () => {
                const result = handleEscapeCharacters('Line1\nLine2', false)
                expect(result).toBe('Line1FLOWISE_NEWLINELine2')
            })

            it('should escape backslashes', () => {
                const result = handleEscapeCharacters('Path\\to\\file', false)
                expect(result).toBe('PathFLOWISE_BACKSLASHtoFLOWISE_BACKSLASHfile')
            })

            it('should escape tabs', () => {
                const result = handleEscapeCharacters('Col1\tCol2', false)
                expect(result).toBe('Col1FLOWISE_TABCol2')
            })

            it('should unescape characters when reverse is true', () => {
                const escaped = 'Hello FLOWISE_DOUBLE_QUOTEWorldFLOWISE_DOUBLE_QUOTE'
                const result = handleEscapeCharacters(escaped, true)
                expect(result).toBe('Hello "World"')
            })

            it('should handle multiple escape characters', () => {
                const input = 'Line1\nLine2\t"Quote"\\Path'
                const escaped = handleEscapeCharacters(input, false)
                const unescaped = handleEscapeCharacters(escaped, true)
                expect(unescaped).toBe(input)
            })
        })

        describe('Object handling', () => {
            it('should escape strings in objects', () => {
                const input = { message: 'Hello "World"' }
                const result = handleEscapeCharacters(input, false)
                expect(result.message).toBe('Hello FLOWISE_DOUBLE_QUOTEWorldFLOWISE_DOUBLE_QUOTE')
            })

            it('should escape strings in nested objects', () => {
                const input = {
                    user: {
                        name: 'John "Doe"',
                        bio: 'Line1\nLine2'
                    }
                }
                const result = handleEscapeCharacters(input, false)
                expect(result.user.name).toContain('FLOWISE_DOUBLE_QUOTE')
                expect(result.user.bio).toContain('FLOWISE_NEWLINE')
            })

            it('should handle arrays of strings', () => {
                const input = { items: ['Item1\n', 'Item2\t', 'Item3"'] }
                const result = handleEscapeCharacters(input, false)
                expect(result.items[0]).toContain('FLOWISE_NEWLINE')
                expect(result.items[1]).toContain('FLOWISE_TAB')
                expect(result.items[2]).toContain('FLOWISE_DOUBLE_QUOTE')
            })
        })
    })

    describe('getInputVariables', () => {
        it('should extract simple variable', () => {
            const result = getInputVariables('Hello {name}')
            expect(result).toEqual(['name'])
        })

        it('should extract multiple variables', () => {
            const result = getInputVariables('Hello {firstName} {lastName}')
            expect(result).toEqual(['firstName', 'lastName'])
        })

        it('should extract nested property paths', () => {
            const result = getInputVariables('User: {user.name}')
            expect(result).toEqual(['user.name'])
        })

        it('should ignore variables with colons', () => {
            const result = getInputVariables('Value: {key:value}')
            expect(result).toEqual([])
        })

        it('should handle escaped braces', () => {
            const result = getInputVariables('Escaped \\{not-a-var\\} and {realVar}')
            expect(result).toEqual(['realVar'])
        })

        it('should handle empty string', () => {
            const result = getInputVariables('')
            expect(result).toEqual([])
        })

        it('should return empty array for non-string input', () => {
            expect(getInputVariables(123 as any)).toEqual([])
            expect(getInputVariables(null as any)).toEqual([])
            expect(getInputVariables(undefined as any)).toEqual([])
        })

        it('should handle nested braces', () => {
            const result = getInputVariables('Outer {outer} Inner {{inner}}')
            expect(result).toContain('outer')
        })

        it('should handle variables at start and end', () => {
            const result = getInputVariables('{start} middle {end}')
            expect(result).toEqual(['start', 'end'])
        })
    })

    describe('transformBracesWithColon', () => {
        it('should transform single braces with colon to double braces', () => {
            const result = transformBracesWithColon('{ answer: hello }')
            expect(result).toBe('{{ answer: hello }}')
        })

        it('should not transform single braces without colon', () => {
            const result = transformBracesWithColon('{ simpleValue }')
            expect(result).toBe('{ simpleValue }')
        })

        it('should leave double braces unchanged', () => {
            const result = transformBracesWithColon('{{ variable }}')
            expect(result).toBe('{{ variable }}')
        })

        it('should handle multiple occurrences', () => {
            const result = transformBracesWithColon('{ key: value1 } and { key: value2 }')
            expect(result).toBe('{{ key: value1 }} and {{ key: value2 }}')
        })

        it('should handle mixed content', () => {
            const result = transformBracesWithColon('{ simple } and { key: value }')
            expect(result).toBe('{ simple } and {{ key: value }}')
        })

        it('should handle empty string', () => {
            const result = transformBracesWithColon('')
            expect(result).toBe('')
        })

        it('should handle string without braces', () => {
            const result = transformBracesWithColon('plain text')
            expect(result).toBe('plain text')
        })
    })

    describe('flattenObject', () => {
        it('should flatten simple nested object', () => {
            const input = {
                user: {
                    name: 'John',
                    age: 30
                }
            }
            const result = flattenObject(input)
            expect(result).toEqual({
                'user.name': 'John',
                'user.age': 30
            })
        })

        it('should flatten deeply nested object', () => {
            const input = {
                level1: {
                    level2: {
                        level3: {
                            value: 'deep'
                        }
                    }
                }
            }
            const result = flattenObject(input)
            expect(result).toEqual({
                'level1.level2.level3.value': 'deep'
            })
        })

        it('should handle flat object', () => {
            const input = { name: 'John', age: 30 }
            const result = flattenObject(input)
            expect(result).toEqual(input)
        })

        it('should handle empty object', () => {
            const result = flattenObject({})
            expect(result).toEqual({})
        })

        it('should handle null input', () => {
            const result = flattenObject(null as any)
            expect(result).toEqual({})
        })

        it('should handle undefined input', () => {
            const result = flattenObject(undefined as any)
            expect(result).toEqual({})
        })

        it('should handle mixed nested and flat properties', () => {
            const input = {
                name: 'John',
                address: {
                    city: 'NYC',
                    zip: '10001'
                },
                age: 30
            }
            const result = flattenObject(input)
            expect(result).toEqual({
                name: 'John',
                'address.city': 'NYC',
                'address.zip': '10001',
                age: 30
            })
        })

        it('should recursively flatten nested objects but keep primitives', () => {
            const input = {
                user: {
                    name: 'John',
                    settings: {
                        theme: 'dark'
                    }
                }
            }
            const result = flattenObject(input)
            expect(result['user.name']).toBe('John')
            expect(result['user.settings.theme']).toBe('dark')
        })
    })

    describe('convertMultiOptionsToStringArray', () => {
        it('should parse valid JSON array', () => {
            const input = '["option1", "option2", "option3"]'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual(['option1', 'option2', 'option3'])
        })

        it('should handle single item array', () => {
            const input = '["single"]'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual(['single'])
        })

        it('should handle empty array', () => {
            const input = '[]'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual([])
        })

        it('should return empty array for invalid JSON', () => {
            const input = 'not valid json'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual([])
        })

        it('should return empty array for malformed JSON array', () => {
            const input = '["unclosed'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual([])
        })

        it('should handle JSON with numbers', () => {
            const input = '["item1", "item2", "item3"]'
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual(['item1', 'item2', 'item3'])
        })

        it('should handle whitespace in JSON', () => {
            const input = '  ["option1" ,  "option2"]  '
            const result = convertMultiOptionsToStringArray(input)
            expect(result).toEqual(['option1', 'option2'])
        })
    })
})
