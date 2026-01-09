import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
    getCachedThreadId,
    cacheThreadId,
    removeCachedThreadId,
    resolveThreadId
} from '../../../src/utils/langgraph/execution/graphCache'

export function graphCacheTest() {
describe('graphCache - resolveThreadId', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        // Clear any cached threadIds from previous tests
        // We do this by removing any potentially cached entries
    })

    afterEach(() => {
        // Clean up any cached threadIds
        removeCachedThreadId('chat-123')
        removeCachedThreadId('test-chat')
    })

    describe('persistent state mode', () => {
        it('should use persist:sessionId when startPersistState is true', () => {
            const result = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-456',
                sessionId: 'session-789',
                startPersistState: true
            })

            expect(result).toBe('persist:session-789')
        })

        it('should use unique threadId when startPersistState is false', () => {
            const result = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-456',
                sessionId: 'session-789',
                startPersistState: false
            })

            expect(result).toBe('chat-123-exec-456')
        })

        it('should use unique threadId when startPersistState is undefined', () => {
            const result = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-456',
                sessionId: 'session-789'
            })

            expect(result).toBe('chat-123-exec-456')
        })

        it('should use unique threadId when sessionId is not provided even if startPersistState is true', () => {
            const result = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-456',
                startPersistState: true
            })

            expect(result).toBe('chat-123-exec-456')
        })
    })

    describe('resume mode (humanInput)', () => {
        it('should use cached threadId when humanInput is provided and threadId is cached', () => {
            // Setup: cache a threadId
            cacheThreadId('test-chat', 'cached-thread-id')

            const result = resolveThreadId({
                chatId: 'test-chat',
                executionId: 'exec-456',
                humanInput: { type: 'proceed', feedback: 'yes' }
            })

            expect(result).toBe('cached-thread-id')
        })

        it('should remove cached threadId after retrieval', () => {
            // Setup: cache a threadId
            cacheThreadId('test-chat', 'cached-thread-id')

            // First call should return cached value
            resolveThreadId({
                chatId: 'test-chat',
                executionId: 'exec-456',
                humanInput: { type: 'proceed' }
            })

            // Verify it was removed
            expect(getCachedThreadId('test-chat')).toBeUndefined()
        })

        it('should fallback to providedThreadId when no cached threadId for resume', () => {
            const result = resolveThreadId({
                chatId: 'test-chat',
                executionId: 'exec-456',
                humanInput: { type: 'proceed' },
                providedThreadId: 'provided-thread-id'
            })

            expect(result).toBe('provided-thread-id')
        })

        it('should fallback to chatId when no cached or provided threadId for resume', () => {
            const result = resolveThreadId({
                chatId: 'test-chat',
                executionId: 'exec-456',
                humanInput: { type: 'proceed' }
            })

            expect(result).toBe('test-chat')
        })

        it('should prioritize humanInput over startPersistState', () => {
            // Even with startPersistState=true, humanInput should use the cached threadId
            cacheThreadId('test-chat', 'cached-thread-id')

            const result = resolveThreadId({
                chatId: 'test-chat',
                executionId: 'exec-456',
                sessionId: 'session-789',
                humanInput: { type: 'proceed' },
                startPersistState: true
            })

            expect(result).toBe('cached-thread-id')
        })
    })

    describe('default mode', () => {
        it('should generate unique threadId format chatId-executionId', () => {
            const result = resolveThreadId({
                chatId: 'my-chat-id',
                executionId: 'my-exec-id'
            })

            expect(result).toBe('my-chat-id-my-exec-id')
        })

        it('should generate different threadIds for different executions', () => {
            const result1 = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-1'
            })

            const result2 = resolveThreadId({
                chatId: 'chat-123',
                executionId: 'exec-2'
            })

            expect(result1).toBe('chat-123-exec-1')
            expect(result2).toBe('chat-123-exec-2')
            expect(result1).not.toBe(result2)
        })
    })

    describe('thread caching functions', () => {
        it('should cache and retrieve threadId', () => {
            cacheThreadId('chat-abc', 'thread-xyz')

            expect(getCachedThreadId('chat-abc')).toBe('thread-xyz')
        })

        it('should return undefined for non-cached chatId', () => {
            expect(getCachedThreadId('non-existent')).toBeUndefined()
        })

        it('should remove cached threadId', () => {
            cacheThreadId('chat-abc', 'thread-xyz')
            removeCachedThreadId('chat-abc')

            expect(getCachedThreadId('chat-abc')).toBeUndefined()
        })

        it('should handle removing non-existent threadId gracefully', () => {
            // Should not throw
            expect(() => removeCachedThreadId('non-existent')).not.toThrow()
        })

        it('should allow overwriting cached threadId', () => {
            cacheThreadId('chat-abc', 'thread-1')
            cacheThreadId('chat-abc', 'thread-2')

            expect(getCachedThreadId('chat-abc')).toBe('thread-2')

            // Cleanup
            removeCachedThreadId('chat-abc')
        })
    })
})
}
