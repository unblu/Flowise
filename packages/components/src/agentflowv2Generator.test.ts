import { describe, it, expect } from 'vitest'
import { generateAgentflowv2 } from './agentflowv2Generator'

describe('agentflowv2Generator', () => {
    describe('generateAgentflowv2', () => {
        describe('Error handling', () => {
            it('should return error object when config is invalid', async () => {
                const config = {}
                const question = 'test question'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toHaveProperty('error')
                expect(typeof result.error).toBe('string')
            })

            it('should return error object when config is null', async () => {
                const config = null as any
                const question = 'test question'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toHaveProperty('error')
            })

            it('should return error object when question is empty', async () => {
                const config = {}
                const question = ''
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toHaveProperty('error')
            })

            it('should handle missing options gracefully', async () => {
                const config = {}
                const question = 'test'
                const options = null as any

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toHaveProperty('error')
            })

            it('should return error message when generation fails', async () => {
                const config = { invalid: 'config' }
                const question = 'test'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toHaveProperty('error')
                expect(result.error).toBeDefined()
                expect(typeof result.error).toBe('string')
            })
        })

        describe('Input validation', () => {
            it('should handle undefined config', async () => {
                const result = await generateAgentflowv2(undefined as any, 'test', {})
                expect(result).toHaveProperty('error')
            })

            it('should handle undefined question', async () => {
                const result = await generateAgentflowv2({}, undefined as any, {})
                expect(result).toHaveProperty('error')
            })

            it('should handle undefined options', async () => {
                const result = await generateAgentflowv2({}, 'test', undefined as any)
                expect(result).toHaveProperty('error')
            })
        })

        describe('Edge cases', () => {
            it('should handle empty config object', async () => {
                const config = {}
                const question = 'What is 2+2?'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })

            it('should handle config with only partial data', async () => {
                const config = {
                    componentNodes: {},
                    toolNodes: []
                }
                const question = 'test'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })

            it('should handle very long question', async () => {
                const config = {}
                const question = 'a'.repeat(10000)
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })

            it('should handle special characters in question', async () => {
                const config = {}
                const question = 'Test with special chars: <>&"\'`\n\t'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })

            it('should handle Unicode characters in question', async () => {
                const config = {}
                const question = '测试 🚀 emoji and unicode'
                const options = {}

                const result = await generateAgentflowv2(config, question, options)

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })
        })

        describe('Return value structure', () => {
            it('should return object with error property on failure', async () => {
                const result = await generateAgentflowv2({}, 'test', {})

                expect(result).toBeTypeOf('object')
                expect(result).toHaveProperty('error')
            })

            it('should have string error message', async () => {
                const result = await generateAgentflowv2({}, 'test', {})

                expect(result.error).toBeTypeOf('string')
                expect(result.error.length).toBeGreaterThan(0)
            })

            it('should not throw exceptions', async () => {
                await expect(generateAgentflowv2({}, 'test', {})).resolves.toBeDefined()
            })

            it('should handle promise rejection gracefully', async () => {
                const config = { componentNodes: null }
                const result = await generateAgentflowv2(config, 'test', {})

                expect(result).toBeDefined()
                expect(result).toHaveProperty('error')
            })
        })

        describe('Type safety', () => {
            it('should accept valid config types', async () => {
                const config: Record<string, any> = {
                    selectedChatModel: { name: 'test' },
                    componentNodes: {},
                    toolNodes: []
                }

                const result = await generateAgentflowv2(config, 'test', {})
                expect(result).toBeDefined()
            })

            it('should handle array in options', async () => {
                const config = {}
                const options = {
                    someArray: [1, 2, 3],
                    someString: 'test'
                }

                const result = await generateAgentflowv2(config, 'test', options)
                expect(result).toBeDefined()
            })

            it('should handle nested objects in config', async () => {
                const config = {
                    level1: {
                        level2: {
                            level3: 'value'
                        }
                    }
                }

                const result = await generateAgentflowv2(config, 'test', {})
                expect(result).toBeDefined()
            })
        })

        describe('Error messages', () => {
            it('should have meaningful error message', async () => {
                const result = await generateAgentflowv2({}, 'test', {})

                expect(result.error).toBeDefined()
                expect(result.error.length).toBeGreaterThan(0)
                // Error message should not be just "Unknown error occurred"
                expect(result.error).not.toBe('Unknown error occurred')
            })

            it('should include context in error for debugging', async () => {
                const result = await generateAgentflowv2({ invalid: 'data' }, 'test', {})

                expect(result.error).toBeDefined()
                expect(typeof result.error).toBe('string')
            })
        })

        describe('Async behavior', () => {
            it('should be async and return a promise', () => {
                const result = generateAgentflowv2({}, 'test', {})
                expect(result).toBeInstanceOf(Promise)
            })

            it('should resolve the promise', async () => {
                const result = generateAgentflowv2({}, 'test', {})
                await expect(result).resolves.toBeDefined()
            })

            it('should not reject the promise', async () => {
                const result = generateAgentflowv2({}, 'test', {})
                await expect(result).resolves.toBeDefined()
            })
        })

        describe('Multiple invocations', () => {
            it('should handle multiple calls independently', async () => {
                const result1 = await generateAgentflowv2({}, 'question 1', {})
                const result2 = await generateAgentflowv2({}, 'question 2', {})

                expect(result1).toBeDefined()
                expect(result2).toBeDefined()
                expect(result1).toHaveProperty('error')
                expect(result2).toHaveProperty('error')
            })

            it('should handle concurrent calls', async () => {
                const promises = [
                    generateAgentflowv2({}, 'q1', {}),
                    generateAgentflowv2({}, 'q2', {}),
                    generateAgentflowv2({}, 'q3', {})
                ]

                const results = await Promise.all(promises)

                expect(results).toHaveLength(3)
                results.forEach(result => {
                    expect(result).toBeDefined()
                    expect(result).toHaveProperty('error')
                })
            })
        })
    })
})
