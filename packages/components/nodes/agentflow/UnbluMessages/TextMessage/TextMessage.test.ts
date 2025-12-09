import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { INodeData, ICommonObject, IServerSideEventStreamer } from '../../../../src/Interface'

describe('UnbluTextMessage_Agentflow', () => {
    let nodeClass: any
    let UnbluTextMessage_Agentflow: any

    beforeEach(async () => {
        const module = await import('./TextMessage')
        UnbluTextMessage_Agentflow = module.nodeClass
        nodeClass = new UnbluTextMessage_Agentflow()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Unblu Text Message')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('unbluTextMessageAgentflow')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Unblu Messages')
        })

        it('should have correct type', () => {
            expect(nodeClass.type).toBe('UnbluTextMessage')
        })

        it('should have correct version', () => {
            expect(nodeClass.version).toBe(1.0)
        })

        it('should have correct color', () => {
            expect(nodeClass.color).toBe('#00A6B4')
        })

        it('should have empty icon (uses AGENTFLOW_ICONS based on name)', () => {
            expect(nodeClass.icon).toBe('')
        })

        it('should have required inputs defined', () => {
            const inputNames = nodeClass.inputs.map((input: { name: string }) => input.name)
            expect(inputNames).toContain('text')
            expect(inputNames).toContain('textType')
            expect(inputNames).toContain('fallbackText')
            expect(inputNames).toContain('locale')
            expect(inputNames).toContain('quickReplies')
            expect(inputNames).toContain('waitForResponse')
        })
    })

    describe('run() - Immediate Execution (waitForResponse = false)', () => {
        it('should return TextPostMessageData with simple text', async () => {
            const nodeData: INodeData = {
                id: 'test-node-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Hello, how can I help you?',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: { sessionId: 'test-session' },
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.id).toBe('test-node-1')
            expect(result.name).toBe('unbluTextMessageAgentflow')
            expect(result.output.$_type).toBe('TextPostMessageData')
            expect(result.output.type).toBe('TEXT')
            expect(result.output.text).toBe('Hello, how can I help you?')
            expect(result.output.textType).toBe('SIMPLE_TEXT')
        })

        it('should return TextPostMessageData with markdown text', async () => {
            const nodeData: INodeData = {
                id: 'test-node-2',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: '**Bold** and *italic* text',
                    textType: 'MARKDOWN',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: {},
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.$_type).toBe('TextPostMessageData')
            expect(result.output.textType).toBe('MARKDOWN')
            expect(result.output.text).toBe('**Bold** and *italic* text')
        })

        it('should include fallbackText when provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-3',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: '**Hello!**',
                    textType: 'MARKDOWN',
                    fallbackText: 'Hello!',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.fallbackText).toBe('Hello!')
        })

        it('should include locale when provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-4',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Guten Tag!',
                    textType: 'SIMPLE_TEXT',
                    locale: 'de-CH',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.locale).toBe('de-CH')
        })

        it('should include quickReplies when provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-5',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'What would you like to do?',
                    textType: 'SIMPLE_TEXT',
                    quickReplies: [{ text: 'Option A' }, { text: 'Option B' }, { text: 'Option C' }],
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.quickReplies).toHaveLength(3)
            expect(result.output.quickReplies[0].$_type).toBe('QuickReply')
            expect(result.output.quickReplies[0].text).toBe('Option A')
            expect(result.output.quickReplies[1].text).toBe('Option B')
            expect(result.output.quickReplies[2].text).toBe('Option C')
        })

        it('should truncate quickReply text to 40 characters', async () => {
            const longText = 'This is a very long quick reply text that exceeds 40 characters'

            const nodeData: INodeData = {
                id: 'test-node-6',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Choose an option:',
                    textType: 'SIMPLE_TEXT',
                    quickReplies: [{ text: longText }],
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.quickReplies[0].text.length).toBeLessThanOrEqual(40)
        })

        it('should limit quickReplies to 13', async () => {
            const quickReplies = Array.from({ length: 20 }, (_, i) => ({ text: `Option ${i + 1}` }))

            const nodeData: INodeData = {
                id: 'test-node-7',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Choose:',
                    textType: 'SIMPLE_TEXT',
                    quickReplies: quickReplies,
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.quickReplies.length).toBeLessThanOrEqual(13)
        })

        it('should not include optional fields when not provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-8',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Simple message',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.fallbackText).toBeUndefined()
            expect(result.output.locale).toBeUndefined()
            expect(result.output.quickReplies).toBeUndefined()
        })
    })

    describe('run() - Wait for Response (waitForResponse = true)', () => {
        it('should return waiting output on initial execution', async () => {
            const nodeData: INodeData = {
                id: 'test-node-wait-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Please confirm your choice',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: { sessionId: 'test-session' },
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.id).toBe('test-node-wait-1')
            expect(result.output.$_type).toBe('TextPostMessageData')
            expect(result.output.content).toBe('Please confirm your choice')
            expect(result.chatHistory).toBeDefined()
            expect(result.chatHistory[0].role).toBe('assistant')
            expect(result.chatHistory[0].content).toBe('Please confirm your choice')
        })

        it('should stream text via SSE when available', async () => {
            const mockStreamer: IServerSideEventStreamer = {
                streamTokenEvent: vi.fn(),
                streamStartEvent: vi.fn(),
                streamCustomEvent: vi.fn(),
                streamSourceDocumentsEvent: vi.fn(),
                streamUsedToolsEvent: vi.fn(),
                streamCalledToolsEvent: vi.fn(),
                streamFileAnnotationsEvent: vi.fn(),
                streamToolEvent: vi.fn(),
                streamAgentReasoningEvent: vi.fn(),
                streamAgentFlowExecutedDataEvent: vi.fn(),
                streamAgentFlowEvent: vi.fn(),
                streamNextAgentEvent: vi.fn(),
                streamNextAgentFlowEvent: vi.fn(),
                streamActionEvent: vi.fn(),
                streamArtifactsEvent: vi.fn(),
                streamAbortEvent: vi.fn(),
                streamEndEvent: vi.fn(),
                streamUsageMetadataEvent: vi.fn(),
                streamTTSStartEvent: vi.fn(),
                streamTTSDataEvent: vi.fn(),
                streamTTSEndEvent: vi.fn()
            }

            const nodeData: INodeData = {
                id: 'test-node-stream-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Streaming message',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true
                },
                inputParams: []
            }

            const options: ICommonObject = {
                sseStreamer: mockStreamer,
                chatId: 'test-chat-id',
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            await nodeClass.run(nodeData, '', options)

            expect(mockStreamer.streamTokenEvent).toHaveBeenCalledWith('test-chat-id', 'Streaming message')
        })

        it('should handle user response on resume execution', async () => {
            const nodeData: INodeData = {
                id: 'test-node-resume-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Please confirm',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    humanInput: JSON.stringify({
                        type: 'proceed',
                        startNodeId: 'test-node-resume-1',
                        feedback: 'Yes, I confirm'
                    })
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: { sessionId: 'test-session' },
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.userResponse).toBe('Yes, I confirm')
            expect(result.chatHistory).toBeDefined()
            expect(result.chatHistory[0].role).toBe('user')
            expect(result.chatHistory[0].content).toBe('Yes, I confirm')
        })

        it('should handle user response without feedback', async () => {
            const nodeData: INodeData = {
                id: 'test-node-resume-2',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Please confirm',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    humanInput: JSON.stringify({
                        type: 'proceed',
                        startNodeId: 'test-node-resume-2'
                    })
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: { sessionId: 'test-session' },
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.userResponse).toBe('proceed')
            expect(result.chatHistory).toBeUndefined()
        })
    })

    describe('run() - Edge Cases', () => {
        it('should handle empty text', async () => {
            const nodeData: INodeData = {
                id: 'test-node-empty',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: '',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.text).toBe('')
        })

        it('should handle missing inputs gracefully', async () => {
            const nodeData: INodeData = {
                id: 'test-node-missing',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {},
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.$_type).toBe('TextPostMessageData')
            expect(result.output.text).toBe('')
            expect(result.output.textType).toBe('SIMPLE_TEXT')
        })

        it('should handle undefined options gracefully', async () => {
            const nodeData: INodeData = {
                id: 'test-node-undef',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.$_type).toBe('TextPostMessageData')
            expect(result.state).toEqual({})
        })

        it('should preserve state from options', async () => {
            const nodeData: INodeData = {
                id: 'test-node-state',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: {
                    state: {
                        customKey: 'customValue',
                        counter: 42
                    },
                    chatHistory: []
                }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.state.customKey).toBe('customValue')
            expect(result.state.counter).toBe(42)
        })

        it('should handle empty quickReplies array', async () => {
            const nodeData: INodeData = {
                id: 'test-node-empty-qr',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Unblu Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT',
                    quickReplies: [],
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {
                agentflowRuntime: { state: {}, chatHistory: [] }
            }

            const result = await nodeClass.run(nodeData, '', options)

            expect(result.output.quickReplies).toBeUndefined()
        })
    })
})
