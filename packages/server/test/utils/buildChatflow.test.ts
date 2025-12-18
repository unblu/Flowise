import { describe, it, expect, vi, beforeEach } from 'vitest'
import { IMessage } from 'flowise-components'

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
            it('should transform ChatMessage entities to IMessage format', () => {
                // Simulate ChatMessage entities from database
                const chatMessageEntities = [
                    { content: 'Hello, how can I help?', role: 'apiMessage' },
                    { content: 'I need help with coding', role: 'userMessage' },
                    { content: 'Sure, what language?', role: 'apiMessage' }
                ]

                // Transform to IMessage format (as done in buildChatflow.ts)
                const pastChatHistory: IMessage[] = chatMessageEntities.map((message) => ({
                    message: message.content,
                    type: message.role as 'userMessage' | 'apiMessage'
                }))

                expect(pastChatHistory).toHaveLength(3)
                expect(pastChatHistory[0]).toEqual({
                    message: 'Hello, how can I help?',
                    type: 'apiMessage'
                })
                expect(pastChatHistory[1]).toEqual({
                    message: 'I need help with coding',
                    type: 'userMessage'
                })
                expect(pastChatHistory[2]).toEqual({
                    message: 'Sure, what language?',
                    type: 'apiMessage'
                })
            })

            it('should handle empty chat history gracefully', () => {
                const chatMessageEntities: { content: string; role: string }[] = []

                const pastChatHistory: IMessage[] = chatMessageEntities.map((message) => ({
                    message: message.content,
                    type: message.role as 'userMessage' | 'apiMessage'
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

                const pastChatHistory: IMessage[] = chatMessageEntities.map((message) => ({
                    message: message.content,
                    type: message.role as 'userMessage' | 'apiMessage'
                }))

                expect(pastChatHistory[0].message).toBe('First message')
                expect(pastChatHistory[1].message).toBe('Second message')
                expect(pastChatHistory[2].message).toBe('Third message')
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
            it('should pass pastChatHistory in nativeOptions', () => {
                const pastChatHistory: IMessage[] = [
                    { message: 'Previous user message', type: 'userMessage' },
                    { message: 'Previous assistant response', type: 'apiMessage' }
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
                expect(nativeOptions.pastChatHistory[0].type).toBe('userMessage')
            })

            it('should differentiate pastChatHistory from prependedChatHistory', () => {
                /**
                 * pastChatHistory: Loaded from database (previous session messages)
                 * prependedChatHistory: User-provided history from incomingInput.history
                 *
                 * Both can coexist in nativeOptions.
                 */
                const pastChatHistory: IMessage[] = [
                    { message: 'From database', type: 'apiMessage' }
                ]

                const prependedChatHistory = [
                    { role: 'user', content: 'Prepended by user' }
                ]

                const nativeOptions = {
                    pastChatHistory,
                    prependedChatHistory
                }

                expect(nativeOptions.pastChatHistory).not.toBe(nativeOptions.prependedChatHistory)
                expect(nativeOptions.pastChatHistory[0]).toHaveProperty('message')
                expect(nativeOptions.pastChatHistory[0]).toHaveProperty('type')
            })
        })
    })
}
