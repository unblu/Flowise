import { describe, it, expect, beforeEach, vi } from 'vitest'

vi.mock('../../../src/utils', () => ({
    getBaseClasses: vi.fn(() => ['BaseChatModel']),
    getCredentialData: vi.fn(),
    getCredentialParam: vi.fn()
}))

vi.mock('../../../src/modelLoader', () => ({
    getModels: vi.fn(),
    MODEL_TYPE: { CHAT: 'chat' }
}))

describe('AWSChatBedrock', () => {
    let nodeClass: any

    beforeEach(async () => {
        const module = await import('./AWSChatBedrock')
        nodeClass = new module.nodeClass()
    })

    it('should have correct category', () => {
        expect(nodeClass.category).toBe('Chat Models')
    })

    it('should have baseClasses array', () => {
        expect(Array.isArray(nodeClass.baseClasses)).toBe(true)
    })

    it('should have credential configuration', () => {
        expect(nodeClass.credential).toBeDefined()
    })

    it('should have inputs array', () => {
        expect(Array.isArray(nodeClass.inputs)).toBe(true)
    })
})
