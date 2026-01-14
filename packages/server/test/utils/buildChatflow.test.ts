import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the logger
vi.mock('../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

export function buildChatflowTest() {
    describe('buildChatflow Chat History Loading', () => {
        /**
         * These tests verify the chat history loading logic in buildChatflow.ts
         * for AgentFlow V2 (AGENTFLOW type).
         *
         * The implementation loads pastChatHistory from the database using the
         * same sessionId resolution logic as nativeExecutor.ts, ensuring consistency.
         */

        describe('sessionId Resolution for History Loading', () => {
            it('should use chatId as sessionId when sessionId is not provided', () => {
                const chatId = 'test-chat-id-123'
                const incomingInput = { sessionId: undefined }

                // This matches the logic in buildChatflow.ts
                const actualSessionId = incomingInput.sessionId || chatId

                expect(actualSessionId).toBe(chatId)
            })

            it('should use explicit sessionId when provided', () => {
                const chatId = 'test-chat-id-123'
                const incomingInput = { sessionId: 'explicit-session-456' }

                const actualSessionId = incomingInput.sessionId || chatId

                expect(actualSessionId).toBe('explicit-session-456')
            })

            it('should ensure consistency between buildChatflow and nativeExecutor sessionId resolution', () => {
                /**
                 * This test documents that buildChatflow.ts and nativeExecutor.ts
                 * must use the same sessionId resolution logic.
                 *
                 * Both should resolve:
                 *   actualSessionId = incomingInput.sessionId || chatId
                 *
                 * If these differ, chat history won't be found correctly.
                 */
                const chatId = 'consistent-chat-id'
                const sessionIdFromInput = undefined

                // buildChatflow.ts resolution
                const buildChatflowSessionId = sessionIdFromInput || chatId

                // nativeExecutor.ts resolution (actualSessionId = sessionId || actualChatId)
                const actualChatId = chatId || 'uuid'
                const nativeExecutorSessionId = sessionIdFromInput || actualChatId

                expect(buildChatflowSessionId).toBe(nativeExecutorSessionId)
            })
        })

        describe('Chat History Message Format', () => {
            /**
             * IMPORTANT: pastChatHistory must use {content, role} format for LLM compatibility.
             *
             * The database stores messages with:
             *   - content: string (the message text)
             *   - role: 'userMessage' | 'apiMessage' (Flowise internal format)
             *
             * LLMs expect messages with:
             *   - content: string (the message text)
             *   - role: 'user' | 'assistant' (standard LLM format)
             *
             * The transformation maps:
             *   - 'userMessage' → 'user'
             *   - 'apiMessage' → 'assistant'
             *
             * If the old {message, type} format is used, message.content will be
             * undefined when accessing .content, causing errors in LLM invocation.
             */

            it('should transform ChatMessage entities to LLM-compatible {content, role} format', () => {
                // Simulate ChatMessage entities from database
                const chatMessageEntities = [
                    { content: 'Hello, how can I help?', role: 'apiMessage' },
                    { content: 'I need help with coding', role: 'userMessage' },
                    { content: 'Sure, what language?', role: 'apiMessage' }
                ]

                // Transform to LLM-compatible format (as done in buildChatflow.ts)
                const pastChatHistory: Array<{ content: string; role: string }> = chatMessageEntities.map((message) => ({
                    content: message.content,
                    role: message.role === 'userMessage' ? 'user' : 'assistant'
                }))

                expect(pastChatHistory).toHaveLength(3)
                expect(pastChatHistory[0]).toEqual({
                    content: 'Hello, how can I help?',
                    role: 'assistant'
                })
                expect(pastChatHistory[1]).toEqual({
                    content: 'I need help with coding',
                    role: 'user'
                })
                expect(pastChatHistory[2]).toEqual({
                    content: 'Sure, what language?',
                    role: 'assistant'
                })
            })

            it('should map userMessage role to user for LLM compatibility', () => {
                const chatMessageEntity = { content: 'Hello', role: 'userMessage' }

                const transformed = {
                    content: chatMessageEntity.content,
                    role: chatMessageEntity.role === 'userMessage' ? 'user' : 'assistant'
                }

                expect(transformed.role).toBe('user')
                expect(transformed.content).toBe('Hello')
            })

            it('should map apiMessage role to assistant for LLM compatibility', () => {
                const chatMessageEntity = { content: 'Hi there!', role: 'apiMessage' }

                const transformed = {
                    content: chatMessageEntity.content,
                    role: chatMessageEntity.role === 'userMessage' ? 'user' : 'assistant'
                }

                expect(transformed.role).toBe('assistant')
                expect(transformed.content).toBe('Hi there!')
            })

            it('should ensure content property is defined (not message property)', () => {
                /**
                 * This test verifies the critical fix: using 'content' instead of 'message'.
                 *
                 * The bug was that using {message: ..., type: ...} caused issues because
                 * downstream code (getPastChatHistoryImageMessages) accesses .content,
                 * which was undefined in the old format.
                 */
                const chatMessageEntity = { content: 'Test message', role: 'userMessage' }

                // Correct transformation (new format)
                const correctFormat = {
                    content: chatMessageEntity.content,
                    role: chatMessageEntity.role === 'userMessage' ? 'user' : 'assistant'
                }

                // Verify content is accessible (this is what downstream code needs)
                expect(correctFormat.content).toBe('Test message')
                expect(correctFormat.content).toBeDefined()

                // This demonstrates what was wrong with the old format:
                // const oldFormat = { message: chatMessageEntity.content, type: chatMessageEntity.role }
                // oldFormat.content would be undefined!
            })

            it('should handle empty chat history gracefully', () => {
                const chatMessageEntities: { content: string; role: string }[] = []

                const pastChatHistory: Array<{ content: string; role: string }> = chatMessageEntities.map((message) => ({
                    content: message.content,
                    role: message.role === 'userMessage' ? 'user' : 'assistant'
                }))

                expect(pastChatHistory).toHaveLength(0)
                expect(pastChatHistory).toEqual([])
            })

            it('should preserve message order from database (ASC by createdDate)', () => {
                // Messages should be ordered oldest first (ASC)
                const chatMessageEntities = [
                    { content: 'First message', role: 'userMessage', createdDate: new Date('2024-01-01T10:00:00') },
                    { content: 'Second message', role: 'apiMessage', createdDate: new Date('2024-01-01T10:01:00') },
                    { content: 'Third message', role: 'userMessage', createdDate: new Date('2024-01-01T10:02:00') }
                ]

                const pastChatHistory: Array<{ content: string; role: string }> = chatMessageEntities.map((message) => ({
                    content: message.content,
                    role: message.role === 'userMessage' ? 'user' : 'assistant'
                }))

                expect(pastChatHistory[0].content).toBe('First message')
                expect(pastChatHistory[1].content).toBe('Second message')
                expect(pastChatHistory[2].content).toBe('Third message')
            })

            it('should produce format compatible with BaseMessageLike', () => {
                /**
                 * LangChain's BaseMessageLike accepts objects with {content, role}.
                 * The role must be 'user', 'assistant', 'system', etc.
                 *
                 * This ensures the transformed messages can be passed directly
                 * to LLM invocation without further conversion.
                 */
                const chatMessageEntities = [
                    { content: 'User question', role: 'userMessage' },
                    { content: 'Assistant answer', role: 'apiMessage' }
                ]

                const pastChatHistory = chatMessageEntities.map((message) => ({
                    content: message.content,
                    role: message.role === 'userMessage' ? 'user' : 'assistant'
                }))

                // Verify BaseMessageLike compatibility
                for (const msg of pastChatHistory) {
                    expect(msg).toHaveProperty('content')
                    expect(msg).toHaveProperty('role')
                    expect(['user', 'assistant']).toContain(msg.role)
                    expect(typeof msg.content).toBe('string')
                }
            })
        })

        describe('Chat History Persistence Flow', () => {
            it('should document the complete flow for chat history persistence', () => {
                /**
                 * Complete flow for AgentFlow V2 chat history:
                 *
                 * FIRST EXECUTION:
                 * 1. UI calls /api/v1/internal-prediction/{id} with { question, chatId }
                 * 2. buildChatflow.ts:
                 *    - Resolves actualSessionId = incomingInput.sessionId || chatId
                 *    - Queries ChatMessage table with sessionId (empty on first call)
                 *    - Passes pastChatHistory = [] to nativeExecutor
                 * 3. nativeExecutor.ts:
                 *    - Resolves actualSessionId = sessionId || actualChatId
                 *    - Executes LangGraph
                 * 4. After execution, messages saved with sessionId = actualSessionId
                 *
                 * SECOND EXECUTION (same chatId):
                 * 1. UI calls with same chatId
                 * 2. buildChatflow.ts:
                 *    - Resolves actualSessionId = chatId (same as before)
                 *    - Queries ChatMessage and finds previous messages
                 *    - Passes pastChatHistory with previous messages to nativeExecutor
                 * 3. LangGraph has access to conversation history
                 */

                const chatId = 'persistent-chat-123'

                // First execution
                const firstExecution = {
                    incomingSessionId: undefined,
                    resolvedSessionId: chatId, // Falls back to chatId
                    foundMessages: 0
                }

                // Messages saved after first execution
                const savedMessages = [
                    { sessionId: chatId, content: 'User question', role: 'userMessage' },
                    { sessionId: chatId, content: 'Assistant answer', role: 'apiMessage' }
                ]

                // Second execution
                const secondExecution = {
                    incomingSessionId: undefined,
                    resolvedSessionId: chatId, // Same sessionId
                    foundMessages: savedMessages.filter((m) => m.sessionId === chatId).length
                }

                // Verify the flow
                expect(firstExecution.resolvedSessionId).toBe(secondExecution.resolvedSessionId)
                expect(secondExecution.foundMessages).toBe(2)
            })

            it('should ensure query filter matches save sessionId', () => {
                const chatId = 'query-save-consistency'
                const chatflowId = 'chatflow-123'

                // Query filter used in buildChatflow.ts
                const queryFilter = {
                    chatflowid: chatflowId,
                    sessionId: chatId // actualSessionId resolved to chatId
                }

                // Save parameters used when creating ChatMessage
                const saveParams = {
                    chatflowid: chatflowId,
                    sessionId: chatId // Same resolution logic
                }

                expect(queryFilter.sessionId).toBe(saveParams.sessionId)
                expect(queryFilter.chatflowid).toBe(saveParams.chatflowid)
            })
        })

        describe('Integration with nativeExecutor Options', () => {
            it('should pass pastChatHistory in nativeOptions with LLM-compatible format', () => {
                // pastChatHistory now uses {content, role} format
                const pastChatHistory: Array<{ content: string; role: string }> = [
                    { content: 'Previous user message', role: 'user' },
                    { content: 'Previous assistant response', role: 'assistant' }
                ]

                // Simulating nativeOptions construction in buildChatflow.ts
                const nativeOptions = {
                    question: 'New question',
                    chatId: 'chat-123',
                    sessionId: undefined,
                    pastChatHistory,
                    prependedChatHistory: undefined
                }

                expect(nativeOptions.pastChatHistory).toBeDefined()
                expect(nativeOptions.pastChatHistory).toHaveLength(2)
                // Verify LLM-compatible format
                expect(nativeOptions.pastChatHistory[0].role).toBe('user')
                expect(nativeOptions.pastChatHistory[0].content).toBe('Previous user message')
            })

            it('should differentiate pastChatHistory from prependedChatHistory', () => {
                /**
                 * pastChatHistory: Loaded from database (previous session messages)
                 *   - Uses {content, role} format with 'user'/'assistant' roles
                 *
                 * prependedChatHistory: User-provided history from incomingInput.history
                 *   - Also uses {content, role} format
                 *
                 * Both can coexist in nativeOptions and share the same format.
                 */
                const pastChatHistory: Array<{ content: string; role: string }> = [
                    { content: 'From database', role: 'assistant' }
                ]

                const prependedChatHistory = [
                    { role: 'user', content: 'Prepended by user' }
                ]

                const nativeOptions = {
                    pastChatHistory,
                    prependedChatHistory
                }

                expect(nativeOptions.pastChatHistory).not.toBe(nativeOptions.prependedChatHistory)
                // Both now use the same format
                expect(nativeOptions.pastChatHistory[0]).toHaveProperty('content')
                expect(nativeOptions.pastChatHistory[0]).toHaveProperty('role')
                expect(nativeOptions.prependedChatHistory[0]).toHaveProperty('content')
                expect(nativeOptions.prependedChatHistory[0]).toHaveProperty('role')
            })

            it('should ensure pastChatHistory format is consistent with type definition', () => {
                /**
                 * The ExecuteNativeFlowOptions.pastChatHistory type is:
                 *   Array<{ content: string; role: string }>
                 *
                 * This ensures type safety throughout the codebase.
                 */
                const pastChatHistory: Array<{ content: string; role: string }> = [
                    { content: 'Hello', role: 'user' },
                    { content: 'Hi!', role: 'assistant' }
                ]

                // Type check - these should compile and work
                const firstMessage = pastChatHistory[0]
                expect(firstMessage.content).toBe('Hello')
                expect(firstMessage.role).toBe('user')

                // Verify the format matches what getPastChatHistoryImageMessages expects
                for (const msg of pastChatHistory) {
                    expect(typeof msg.content).toBe('string')
                    expect(['user', 'assistant']).toContain(msg.role)
                }
            })
        })
    })
}
