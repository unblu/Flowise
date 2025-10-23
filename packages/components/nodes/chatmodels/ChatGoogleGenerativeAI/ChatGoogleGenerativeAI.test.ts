import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['BaseChatModel', 'BaseLanguageModel']),
    getCredentialData: vi.fn(),
    getCredentialParam: vi.fn()
}))

vi.mock('../../../src/modelLoader', () => ({
    getModels: vi.fn(),
    MODEL_TYPE: { CHAT: 'chat', LLM: 'llm', EMBEDDING: 'embedding' }
}))

describe('Google', () => {
    let nodeClass: any

    beforeEach(async () => {
        const module = await import('./ChatGoogleGenerativeAI')
        nodeClass = new module.nodeClass()
    })

    describe('Node Properties', () => {
        it('should have correct type', () => {
            expect(nodeClass.type).toBe('ChatGoogleGenerativeAI')
        })

        it('should have correct icon', () => {
            expect(nodeClass.icon).toBe('GoogleGemini.svg')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Chat Models')
        })

        it('should have baseClasses array', () => {
            expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
        })

        it('should have label defined', () => {
            expect(nodeClass.label).toBeDefined()
            expect(nodeClass.label.length).toBeGreaterThan(0)
        })

        it('should have name defined', () => {
            expect(nodeClass.name).toBeDefined()
        })

        it('should have version as number', () => {
            expect(typeof nodeClass.version).toBe('number')
        })
    })

    describe('Credential Configuration', () => {
        it('should have credential configuration', () => {
            expect(nodeClass.credential).toBeDefined()
        })

        it('should accept googleGenerativeAI credentials', () => {
            expect(nodeClass.credential.credentialNames).toContain('googleGenerativeAI')
        })
    })

    describe('Input Parameters', () => {
        it('should have inputs array', () => {
            expect(Array.isArray(nodeClass.inputs)).toBe(true)
        })

        it('should have at least one input', () => {
            expect(nodeClass.inputs.length).toBeGreaterThan(0)
        })

        it('should have modelName input', () => {
            const modelInput = nodeClass.inputs.find((i: any) => i.name === 'modelName')
            expect(modelInput).toBeDefined()
        })
    })
})
