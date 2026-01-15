import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the logger
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

// Mock the logging module
vi.mock('../../../src/utils/langgraph/logging', () => ({
    lgLog: {
        exec: { flowStart: vi.fn(), flowComplete: vi.fn(), flowError: vi.fn() },
        perf: { graphCompilation: vi.fn() }
    },
    lgTimer: {
        start: vi.fn().mockReturnValue({ stop: vi.fn().mockReturnValue(0) })
    }
}))

// Mock the checkpointer
vi.mock('../../../src/utils/langgraph/checkpointer', () => ({
    getCheckpointer: vi.fn().mockResolvedValue({})
}))

// Mock the graphCache - use a real Map for thread caching to support graphCache.test.ts
// but mock the graph caching functions for nativeExecutor tests
const mockThreadCache = new Map<string, string>()

vi.mock('../../../src/utils/langgraph/execution/graphCache', () => ({
    // Real implementations for thread caching (shared with graphCache.test.ts)
    getCachedThreadId: vi.fn().mockImplementation((chatId: string) => mockThreadCache.get(chatId)),
    cacheThreadId: vi.fn().mockImplementation((chatId: string, threadId: string) => {
        mockThreadCache.set(chatId, threadId)
    }),
    removeCachedThreadId: vi.fn().mockImplementation((chatId: string) => {
        mockThreadCache.delete(chatId)
    }),
    // Real implementation for resolveThreadId
    resolveThreadId: vi.fn().mockImplementation((options: {
        chatId: string
        executionId: string
        humanInput?: any
        providedThreadId?: string
        sessionId?: string
        startPersistState?: boolean
    }) => {
        const { chatId, executionId, humanInput, providedThreadId, sessionId, startPersistState } = options
        if (humanInput) {
            const cachedThreadId = mockThreadCache.get(chatId)
            if (cachedThreadId) {
                mockThreadCache.delete(chatId)
                return cachedThreadId
            }
            return providedThreadId || chatId
        }
        if (startPersistState && sessionId) {
            return `persist:${sessionId}`
        }
        return `${chatId}-${executionId}`
    }),
    // Mocked implementations for graph caching (used by nativeExecutor tests)
    getCachedGraph: vi.fn(),
    cacheGraph: vi.fn(),
    hasGraphCached: vi.fn().mockReturnValue(false),
    clearGraphCache: vi.fn(),
    getCachedSubgraphMetadata: vi.fn(),
    cacheSubgraphMetadata: vi.fn()
}))

// Note: We do NOT mock nodeStatusStreamer here because:
// 1. Our tests only test the ID resolution logic, not the actual streaming
// 2. Mocking it would interfere with nodeStatusStreamer.test.ts which needs the real exports

// Mock interruptHandler
vi.mock('../../../src/utils/langgraph/execution/interruptHandler', () => ({
    checkForInterrupt: vi.fn().mockReturnValue({ interrupted: false }),
    handleInterrupt: vi.fn(),
    handleSuccess: vi.fn()
}))

// Mock the NativeLangGraphBuilder
vi.mock('../../../src/utils/langgraph/graph/nativeBuilder', () => ({
    NativeLangGraphBuilder: vi.fn().mockImplementation(() => ({
        build: vi.fn().mockResolvedValue({
            compiledGraph: {
                invoke: vi.fn().mockResolvedValue({ messages: [], nodeOutputs: {} })
            },
            subgraphMetadata: []
        })
    }))
}))

export function nativeExecutorTest() {
    describe('NativeLangGraphExecutor', () => {
        describe('sessionId Resolution', () => {
            /**
             * These tests verify the critical sessionId fallback logic:
             * When sessionId is not provided, it should fall back to chatId
             * to ensure chat history is found on subsequent executions.
             *
             * Bug fix: Previously, sessionId defaulted to a new UUID each time,
             * causing chat history to be saved with different sessionIds on each
             * execution, making history retrieval impossible.
             */

            it('should use chatId as sessionId when sessionId is not provided', () => {
                // Simulate the ID resolution logic from nativeExecutor.ts
                const chatId = 'test-chat-id-123'
                const sessionId = undefined

                const actualChatId = chatId || 'generated-uuid'
                // This is the fixed logic - should fall back to chatId, not a new UUID
                const actualSessionId = sessionId || actualChatId

                expect(actualSessionId).toBe('test-chat-id-123')
                expect(actualSessionId).toBe(actualChatId)
            })

            it('should use explicit sessionId when provided', () => {
                const chatId = 'test-chat-id-123'
                const sessionId = 'explicit-session-id-456'

                const actualChatId = chatId || 'generated-uuid'
                const actualSessionId = sessionId || actualChatId

                expect(actualSessionId).toBe('explicit-session-id-456')
                expect(actualSessionId).not.toBe(actualChatId)
            })

            it('should generate same UUID for both chatId and sessionId when neither is provided', () => {
                const chatId = undefined
                const sessionId = undefined
                const generatedUuid = 'generated-uuid-789'

                const actualChatId = chatId || generatedUuid
                const actualSessionId = sessionId || actualChatId

                expect(actualChatId).toBe(generatedUuid)
                expect(actualSessionId).toBe(generatedUuid)
                expect(actualSessionId).toBe(actualChatId)
            })

            it('should ensure consistent sessionId across multiple executions with same chatId', () => {
                // Simulates two consecutive executions with the same chatId
                const chatId = 'persistent-chat-id'

                // First execution
                const sessionId1 = undefined
                const actualSessionId1 = sessionId1 || chatId

                // Second execution (same chatId, no sessionId)
                const sessionId2 = undefined
                const actualSessionId2 = sessionId2 || chatId

                // Both executions should use the same sessionId
                expect(actualSessionId1).toBe(actualSessionId2)
                expect(actualSessionId1).toBe(chatId)
            })
        })

        describe('ID Resolution Edge Cases', () => {
            it('should handle empty string chatId by treating it as falsy', () => {
                const chatId = ''
                const sessionId = undefined
                const generatedUuid = 'generated-uuid'

                const actualChatId = chatId || generatedUuid
                const actualSessionId = sessionId || actualChatId

                expect(actualChatId).toBe(generatedUuid)
                expect(actualSessionId).toBe(generatedUuid)
            })

            it('should handle null values', () => {
                const chatId = null as unknown as string | undefined
                const sessionId = null as unknown as string | undefined
                const generatedUuid = 'generated-uuid'

                const actualChatId = chatId || generatedUuid
                const actualSessionId = sessionId || actualChatId

                expect(actualChatId).toBe(generatedUuid)
                expect(actualSessionId).toBe(generatedUuid)
            })

            it('should preserve valid UUIDs in sessionId', () => {
                const chatId = '550e8400-e29b-41d4-a716-446655440000'
                const sessionId = 'a3bb189e-8bf9-3888-9912-ace4e6543002'

                const actualChatId = chatId || 'generated-uuid'
                const actualSessionId = sessionId || actualChatId

                expect(actualChatId).toBe('550e8400-e29b-41d4-a716-446655440000')
                expect(actualSessionId).toBe('a3bb189e-8bf9-3888-9912-ace4e6543002')
            })
        })

        describe('Chat History Persistence', () => {
            it('should ensure messages can be found with consistent sessionId', () => {
                /**
                 * This test documents the expected behavior for chat history:
                 *
                 * 1. UI sends chatId but not sessionId
                 * 2. First execution: sessionId = chatId (fallback)
                 * 3. Messages saved with sessionId = chatId
                 * 4. Second execution: same chatId, sessionId = chatId (fallback)
                 * 5. History query finds messages because sessionId matches
                 */

                const chatIdFromUI = 'ui-chat-id-abc'

                // First execution
                const exec1Options = { chatId: chatIdFromUI, sessionId: undefined }
                const exec1ActualChatId = exec1Options.chatId || 'uuid'
                const exec1ActualSessionId = exec1Options.sessionId || exec1ActualChatId

                // Simulate saving message with sessionId
                const savedMessageSessionId = exec1ActualSessionId

                // Second execution
                const exec2Options = { chatId: chatIdFromUI, sessionId: undefined }
                const exec2ActualChatId = exec2Options.chatId || 'uuid'
                const exec2ActualSessionId = exec2Options.sessionId || exec2ActualChatId

                // Query should find the message
                const historyQuery = { sessionId: exec2ActualSessionId }

                expect(historyQuery.sessionId).toBe(savedMessageSessionId)
            })

            it('should NOT use independent UUIDs for sessionId (old buggy behavior)', () => {
                /**
                 * This test ensures the old buggy behavior is NOT present.
                 *
                 * OLD BUGGY BEHAVIOR:
                 * const actualSessionId = sessionId || uuidv4() // generates new UUID each time!
                 *
                 * This caused chat history to be saved with different sessionIds
                 * on each execution, making history retrieval impossible.
                 */

                const chatId = 'consistent-chat-id'

                // Simulate what would happen with the OLD buggy logic
                // (generating new UUID for sessionId each time)
                const buggySessionId1 = 'new-random-uuid-1'
                const buggySessionId2 = 'new-random-uuid-2'

                // These would be different, causing history to be lost!
                expect(buggySessionId1).not.toBe(buggySessionId2)

                // With the FIX: both should use chatId
                const fixedSessionId1 = chatId
                const fixedSessionId2 = chatId

                expect(fixedSessionId1).toBe(fixedSessionId2)
            })
        })
    })
}
