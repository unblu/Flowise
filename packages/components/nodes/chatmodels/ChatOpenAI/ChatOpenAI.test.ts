import { describe, it, expect, beforeEach, vi } from 'vitest'
import { INodeData } from '../../../src/Interface'

// Mock the dependencies
vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['BaseChatModel', 'BaseLanguageModel']),
    getCredentialData: vi.fn(),
    getCredentialParam: vi.fn()
}))

vi.mock('../../../src/modelLoader', () => ({
    getModels: vi.fn(),
    MODEL_TYPE: {
        CHAT: 'chat',
        LLM: 'llm',
        EMBEDDING: 'embedding'
    }
}))

// Helper function to create a valid INodeData object
function createNodeData(id: string, inputs: any): INodeData {
    return {
        id: id,
        label: 'ChatOpenAI',
        name: 'chatOpenAI',
        type: 'ChatOpenAI',
        icon: 'openai.svg',
        version: 8.3,
        category: 'Chat Models',
        baseClasses: ['ChatOpenAI', 'BaseChatModel'],
        inputs: inputs,
        credential: 'test-credential-id'
    }
}

describe('ChatOpenAI', () => {
    let nodeClass: any
    let ChatOpenAI_ChatModels: any

    beforeEach(async () => {
        const module = await import('./ChatOpenAI')
        ChatOpenAI_ChatModels = module.nodeClass
        nodeClass = new ChatOpenAI_ChatModels()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('ChatOpenAI')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('chatOpenAI')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(8.3)
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('ChatOpenAI')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('openai.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Chat Models')
        })

        it('should have correct description', () => {
            expect(nodeClass.description).toContain('OpenAI')
            expect(nodeClass.description).toContain('Chat endpoint')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
            expect(nodeClass.baseClasses.length).toBeGreaterThan(0)
        })

        it('should include ChatOpenAI in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('ChatOpenAI')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.credential.label).toBe('Connect Credential')
            expect(nodeClass.credential.name).toBe('credential')
            expect(nodeClass.credential.type).toBe('credential')
        })

        it('should accept openAIApi credentials', () => {
            expect(nodeClass.credential.credentialNames).toContain('openAIApi')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have cache input', () => {
            const cacheInput = nodeClass.inputs.find((input: any) => input.name === 'cache')
            expect(cacheInput).toBeDefined()
            expect(cacheInput.type).toBe('BaseCache')
            expect(cacheInput.optional).toBe(true)
        })

        it('should have modelName input with default', () => {
            const modelInput = nodeClass.inputs.find((input: any) => input.name === 'modelName')
            expect(modelInput).toBeDefined()
            expect(modelInput.type).toBe('asyncOptions')
            expect(modelInput.default).toBe('gpt-4o-mini')
        })

        it('should have temperature input with default', () => {
            const tempInput = nodeClass.inputs.find((input: any) => input.name === 'temperature')
            expect(tempInput).toBeDefined()
            expect(tempInput.type).toBe('number')
            expect(tempInput.default).toBe(0.9)
            expect(tempInput.step).toBe(0.1)
        })

        it('should have streaming input', () => {
            const streamInput = nodeClass.inputs.find((input: any) => input.name === 'streaming')
            expect(streamInput).toBeDefined()
            expect(streamInput.type).toBe('boolean')
            expect(streamInput.default).toBe(true)
        })

        it('should have maxTokens input as optional', () => {
            const maxTokensInput = nodeClass.inputs.find((input: any) => input.name === 'maxTokens')
            expect(maxTokensInput).toBeDefined()
            expect(maxTokensInput.optional).toBe(true)
        })

        it('should have topP input', () => {
            const topPInput = nodeClass.inputs.find((input: any) => input.name === 'topP')
            expect(topPInput).toBeDefined()
            expect(topPInput.type).toBe('number')
        })

        it('should have frequencyPenalty input', () => {
            const freqInput = nodeClass.inputs.find((input: any) => input.name === 'frequencyPenalty')
            expect(freqInput).toBeDefined()
            expect(freqInput.type).toBe('number')
        })

        it('should have presencePenalty input', () => {
            const presInput = nodeClass.inputs.find((input: any) => input.name === 'presencePenalty')
            expect(presInput).toBeDefined()
            expect(presInput.type).toBe('number')
        })

        it('should have timeout input', () => {
            const timeoutInput = nodeClass.inputs.find((input: any) => input.name === 'timeout')
            expect(timeoutInput).toBeDefined()
        })

        it('should have basePath input', () => {
            const basePathInput = nodeClass.inputs.find((input: any) => input.name === 'basepath')
            expect(basePathInput).toBeDefined()
        })
    })

    describe('listModels method', () => {
        it('should have listModels method or be optional', () => {
            if (nodeClass.listModels) {
                expect(typeof nodeClass.listModels).toBe('function')
            } else {
                // listModels is optional, this is acceptable
                expect(nodeClass.listModels).toBeUndefined()
            }
        })

        it('should call getModels with correct parameters if method exists', async () => {
            if (!nodeClass.listModels) {
                // Skip test if method doesn't exist
                return
            }

            const { getModels, MODEL_TYPE } = await import('../../../src/modelLoader')
            vi.mocked(getModels).mockResolvedValue([
                { name: 'gpt-4', label: 'GPT-4' },
                { name: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo' }
            ])

            const models = await nodeClass.listModels()

            expect(getModels).toHaveBeenCalledWith(MODEL_TYPE.CHAT, 'chatOpenAI')
            expect(models).toHaveLength(2)
        })
    })

    describe('Input validation', () => {
        it('should validate required parameters exist', () => {
            const requiredParams = ['modelName', 'temperature']
            requiredParams.forEach(param => {
                const input = nodeClass.inputs.find((i: any) => i.name === param)
                expect(input).toBeDefined()
            })
        })

        it('should have numeric inputs with proper constraints', () => {
            const numericInputs = nodeClass.inputs.filter((i: any) => i.type === 'number')
            numericInputs.forEach((input: any) => {
                if (input.step) {
                    expect(typeof input.step).toBe('number')
                }
            })
        })

        it('should mark additional parameters correctly', () => {
            const additionalParams = nodeClass.inputs.filter((i: any) => i.additionalParams === true)
            expect(additionalParams.length).toBeGreaterThan(0)
        })
    })

    describe('Node metadata', () => {
        it('should have all required metadata fields', () => {
            expect(nodeClass.label).toBeDefined()
            expect(nodeClass.name).toBeDefined()
            expect(nodeClass.version).toBeDefined()
            expect(nodeClass.type).toBeDefined()
            expect(nodeClass.icon).toBeDefined()
            expect(nodeClass.category).toBeDefined()
            expect(nodeClass.description).toBeDefined()
            expect(nodeClass.baseClasses).toBeDefined()
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.inputs).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
            expect(nodeClass.version).toBeGreaterThan(0)
        })

        it('should have non-empty description', () => {
            expect(nodeClass.description.length).toBeGreaterThan(0)
        })
    })

    describe('Edge cases', () => {
        it('should handle inputs array properly', () => {
            expect(nodeClass.inputs).toBeDefined()
            expect(Array.isArray(nodeClass.inputs)).toBe(true)

            // Each input should have required properties
            nodeClass.inputs.forEach((input: any) => {
                expect(input.label).toBeDefined()
                expect(input.name).toBeDefined()
                expect(input.type).toBeDefined()
            })
        })

        it('should have unique input names', () => {
            const names = nodeClass.inputs.map((i: any) => i.name)
            const uniqueNames = new Set(names)
            expect(uniqueNames.size).toBe(names.length)
        })

        it('should have consistent naming convention', () => {
            expect(nodeClass.name).toMatch(/^[a-z][a-zA-Z0-9]*$/)
            expect(nodeClass.type).toMatch(/^[A-Z][a-zA-Z0-9]*$/)
        })
    })
})
