import { describe, it, expect, beforeEach, vi } from 'vitest'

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

describe('AzureChatOpenAI', () => {
    let nodeClass: any
    let AzureChatOpenAI_ChatModels: any

    beforeEach(async () => {
        const module = await import('./AzureChatOpenAI')
        AzureChatOpenAI_ChatModels = module.nodeClass
        nodeClass = new AzureChatOpenAI_ChatModels()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Azure ChatOpenAI')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('azureChatOpenAI')
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('AzureChatOpenAI')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('Azure.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Chat Models')
        })

        it('should have description containing Azure', () => {
            expect(nodeClass.description).toContain('Azure')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
        })

        it('should include AzureChatOpenAI in baseClasses', () => {
            expect(nodeClass.baseClasses).toContain('AzureChatOpenAI')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
            expect(nodeClass.credential.name).toBe('credential')
        })

        it('should accept azureOpenAIApi credentials', () => {
            expect(nodeClass.credential.credentialNames).toContain('azureOpenAIApi')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have modelName input', () => {
            const modelInput = nodeClass.inputs.find((input: any) => input.name === 'modelName')
            expect(modelInput).toBeDefined()
        })

        it('should have temperature input', () => {
            const tempInput = nodeClass.inputs.find((input: any) => input.name === 'temperature')
            expect(tempInput).toBeDefined()
            expect(tempInput.type).toBe('number')
        })

        it('should have streaming input', () => {
            const streamInput = nodeClass.inputs.find((input: any) => input.name === 'streaming')
            expect(streamInput).toBeDefined()
            expect(streamInput.type).toBe('boolean')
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
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
        })
    })
})
