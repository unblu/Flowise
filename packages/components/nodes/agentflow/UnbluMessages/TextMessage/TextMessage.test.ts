import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { INodeData, ICommonObject } from '../../../../src/Interface'

// Mock @langchain/langgraph interrupt function
vi.mock('@langchain/langgraph', () => ({
    interrupt: vi.fn()
}))

import { interrupt } from '@langchain/langgraph'

describe('UnbluTextMessage_Agentflow', () => {
    let nodeClass: any
    let UnbluTextMessage_Agentflow: any

    beforeEach(async () => {
        vi.clearAllMocks()
        const module = await import('./TextMessage')
        UnbluTextMessage_Agentflow = module.nodeClass
        nodeClass = new UnbluTextMessage_Agentflow()
    })

    describe('Node Properties', () => {
        it('should have correct label', () => {
            expect(nodeClass.label).toBe('Text Message')
        })

        it('should have correct name', () => {
            expect(nodeClass.name).toBe('unbluTextMessageAgentflow')
        })

        it('should have correct category', () => {
            expect(nodeClass.category).toBe('Chat Messages')
        })

        it('should have correct categories array', () => {
            expect(nodeClass.categories).toEqual(['Chat Messages', 'Dialog Messages'])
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
            expect(inputNames).toContain('waitForResponse')
            expect(inputNames).toContain('quickReplies')
            expect(inputNames).toContain('fallbackText')
            expect(inputNames).toContain('locale')
        })

        it('should have waitForResponse input with default false', () => {
            const waitForResponseInput = nodeClass.inputs.find((input: { name: string }) => input.name === 'waitForResponse')
            expect(waitForResponseInput).toBeDefined()
            expect(waitForResponseInput.type).toBe('boolean')
            expect(waitForResponseInput.default).toBe(false)
        })

        it('should have outputs defined', () => {
            expect(nodeClass.outputs).toBeDefined()
            expect(nodeClass.outputs).toHaveLength(1)
            expect(nodeClass.outputs[0].name).toBe('next')
        })
    })

    describe('run() - waitForResponse disabled (Immediate Return)', () => {
        it('should return LangGraph-compatible state update with simple text', async () => {
            const nodeData: INodeData = {
                id: 'test-node-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Hello, how can I help you?',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: { sessionId: 'test-session' }, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            // Should NOT call interrupt when waitForResponse is false
            expect(interrupt).not.toHaveBeenCalled()

            // LangGraph state update format
            expect(result.messages).toBeDefined()
            expect(result.messages).toHaveLength(1)
            expect(result.state).toEqual({ sessionId: 'test-session' })
            expect(result.output.nodeResult.$_type).toBe('TextPostMessageData')
            expect(result.output.nodeResult.type).toBe('TEXT')
            expect(result.output.nodeResult.text).toBe('Hello, how can I help you?')
            expect(result.output.nodeResult.textType).toBe('SIMPLE_TEXT')
            expect(result.output.content).toBe('Hello, how can I help you?')
            expect(result.chatHistory).toEqual([{ role: 'assistant', content: 'Hello, how can I help you?' }])
        })

        it('should return immediately with quickReplies in messageData when waitForResponse is false', async () => {
            const nodeData: INodeData = {
                id: 'test-node-qr-no-wait',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Here are some options:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false,
                    quickReplies: [{ text: 'Option A' }, { text: 'Option B' }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            // Should NOT call interrupt - workflow continues immediately
            expect(interrupt).not.toHaveBeenCalled()

            // QuickReplies should be included in messageData for display
            expect(result.output.nodeResult.quickReplies).toHaveLength(2)
            expect(result.output.nodeResult.quickReplies[0]).toEqual({ $_type: 'QuickReply', text: 'Option A' })

            // Content should be the message text (no user response)
            expect(result.output.content).toBe('Here are some options:')
        })

        it('should return TextPostMessageData with markdown text', async () => {
            const nodeData: INodeData = {
                id: 'test-node-2',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: '**Bold** and *italic* text',
                    textType: 'MARKDOWN'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.$_type).toBe('TextPostMessageData')
            expect(result.output.nodeResult.textType).toBe('MARKDOWN')
            expect(result.output.nodeResult.text).toBe('**Bold** and *italic* text')
        })

        it('should include fallbackText when provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-3',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: '**Hello!**',
                    textType: 'MARKDOWN',
                    fallbackText: 'Hello!'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.fallbackText).toBe('Hello!')
        })

        it('should include locale when provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-4',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Guten Tag!',
                    textType: 'SIMPLE_TEXT',
                    locale: 'de-CH'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.locale).toBe('de-CH')
        })

        it('should not include optional fields when not provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-5',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Simple message',
                    textType: 'SIMPLE_TEXT'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.fallbackText).toBeUndefined()
            expect(result.output.nodeResult.locale).toBeUndefined()
            expect(result.output.nodeResult.quickReplies).toBeUndefined()
        })
    })

    describe('run() - waitForResponse enabled (Interrupt & Wait)', () => {
        it('should call interrupt() when waitForResponse is true (no quickReplies)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-wait-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'What would you like to do?',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: { sessionId: 'test-session' }, messages: [] }

            // Mock interrupt to return user's typed response
            ;(interrupt as any).mockReturnValue({
                type: 'proceed',
                feedback: 'I need help with my account'
            })

            const result = await nodeClass.run(nodeData, input, options)

            // Verify interrupt was called with enableFeedback: true for text input
            expect(interrupt).toHaveBeenCalledWith({
                description: 'What would you like to do?',
                messageData: expect.objectContaining({
                    $_type: 'TextPostMessageData'
                }),
                nodeId: 'test-node-wait-1',
                quickReplies: undefined,
                enableFeedback: true,
                nodeOutput: expect.objectContaining({
                    content: 'What would you like to do?',
                    nodeResult: expect.objectContaining({
                        $_type: 'TextPostMessageData'
                    })
                })
            })
        })

        it('should call interrupt() with quickReplies AND enableFeedback when both are set', async () => {
            const nodeData: INodeData = {
                id: 'test-node-wait-qr-1',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'What would you like to do?',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: [{ text: 'Option A' }, { text: 'Option B' }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: { sessionId: 'test-session' }, messages: [] }

            // Mock interrupt to return a selected quick reply
            ;(interrupt as any).mockReturnValue({
                type: 'quickReply_0',
                feedback: 'Option A'
            })

            const result = await nodeClass.run(nodeData, input, options)

            // Verify interrupt was called with quickReplies AND enableFeedback: true
            // User can click button OR type their own message
            expect(interrupt).toHaveBeenCalledWith({
                description: 'What would you like to do?',
                messageData: expect.objectContaining({
                    $_type: 'TextPostMessageData',
                    quickReplies: [
                        { $_type: 'QuickReply', text: 'Option A' },
                        { $_type: 'QuickReply', text: 'Option B' }
                    ]
                }),
                nodeId: 'test-node-wait-qr-1',
                quickReplies: [
                    { $_type: 'QuickReply', text: 'Option A' },
                    { $_type: 'QuickReply', text: 'Option B' }
                ],
                enableFeedback: true,
                nodeOutput: expect.objectContaining({
                    content: 'What would you like to do?',
                    nodeResult: expect.objectContaining({
                        $_type: 'TextPostMessageData',
                        quickReplies: [
                            { $_type: 'QuickReply', text: 'Option A' },
                            { $_type: 'QuickReply', text: 'Option B' }
                        ]
                    })
                })
            })
        })

        it('should return user response as output.content after resume', async () => {
            const nodeData: INodeData = {
                id: 'test-node-wait-2',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'How can I help you?',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            // User typed a custom message
            ;(interrupt as any).mockReturnValue({
                type: 'proceed',
                feedback: 'I want to reset my password'
            })

            const result = await nodeClass.run(nodeData, input, options)

            // The user's response should be the content (passed to next node)
            expect(result.output.content).toBe('I want to reset my password')
            expect(result.output.nodeResult.userResponse).toBe('I want to reset my password')

            // Chat history should show bot message and user response
            expect(result.chatHistory).toEqual([
                { role: 'assistant', content: 'How can I help you?' },
                { role: 'user', content: 'I want to reset my password' }
            ])
        })

        it('should return selected quickReply value as output.content after resume', async () => {
            const nodeData: INodeData = {
                id: 'test-node-qr-2',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Choose your preference:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: [{ text: 'Yes' }, { text: 'No' }, { text: 'Maybe' }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            // User selected "No"
            ;(interrupt as any).mockReturnValue({
                type: 'quickReply_1',
                feedback: 'No'
            })

            const result = await nodeClass.run(nodeData, input, options)

            // The selected quick reply should be the content (passed to next node)
            expect(result.output.content).toBe('No')
            expect(result.output.nodeResult.userResponse).toBe('No')

            // Chat history should show bot message and user selection
            expect(result.chatHistory).toEqual([
                { role: 'assistant', content: 'Choose your preference:' },
                { role: 'user', content: 'No' }
            ])
        })

        it('should include quickReplies in messageData when waitForResponse is true', async () => {
            const nodeData: INodeData = {
                id: 'test-node-qr-3',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Select:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: [{ text: 'A' }, { text: 'B' }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            ;(interrupt as any).mockReturnValue({ feedback: 'A' })

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.quickReplies).toHaveLength(2)
            expect(result.output.nodeResult.quickReplies[0]).toEqual({ $_type: 'QuickReply', text: 'A' })
        })

        it('should truncate quickReply text to 40 characters', async () => {
            const longText = 'This is a very long quick reply text that exceeds 40 characters'

            const nodeData: INodeData = {
                id: 'test-node-qr-4',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Choose:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: [{ text: longText }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            ;(interrupt as any).mockReturnValue({ feedback: longText.substring(0, 40) })

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.quickReplies[0].text.length).toBeLessThanOrEqual(40)
        })

        it('should limit quickReplies to 13', async () => {
            const quickReplies = Array.from({ length: 20 }, (_, i) => ({ text: `Option ${i + 1}` }))

            const nodeData: INodeData = {
                id: 'test-node-qr-5',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Choose:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: quickReplies
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            ;(interrupt as any).mockReturnValue({ feedback: 'Option 1' })

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.quickReplies.length).toBeLessThanOrEqual(13)
        })

        it('should handle user selecting via type field (no feedback)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-qr-6',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Select:',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true,
                    quickReplies: [{ text: 'OK' }]
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            // Only type, no feedback
            ;(interrupt as any).mockReturnValue({ type: 'Selected Value' })

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.content).toBe('Selected Value')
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
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: '',
                    textType: 'SIMPLE_TEXT'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.text).toBe('')
        })

        it('should handle missing inputs gracefully', async () => {
            const nodeData: INodeData = {
                id: 'test-node-missing',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {},
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.output.nodeResult.$_type).toBe('TextPostMessageData')
            expect(result.output.nodeResult.text).toBe('')
            expect(result.output.nodeResult.textType).toBe('SIMPLE_TEXT')
        })

        it('should handle string input (backwards compatibility)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-string',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT'
                },
                inputParams: []
            }

            const options: ICommonObject = {}

            // Pass string input instead of object
            const result = await nodeClass.run(nodeData, 'string-input', options)

            expect(result.output.nodeResult.$_type).toBe('TextPostMessageData')
            expect(result.state).toEqual({})
        })

        it('should preserve state from LangGraph input', async () => {
            const nodeData: INodeData = {
                id: 'test-node-state',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT'
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = {
                state: {
                    customKey: 'customValue',
                    counter: 42
                },
                messages: []
            }

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.state.customKey).toBe('customValue')
            expect(result.state.counter).toBe(42)
        })

        it('should handle empty quickReplies array (no interrupt when waitForResponse is false)', async () => {
            const nodeData: INodeData = {
                id: 'test-node-empty-qr',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: false,
                    quickReplies: []
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            // waitForResponse=false should NOT trigger interrupt regardless of quickReplies
            expect(interrupt).not.toHaveBeenCalled()
            expect(result.output.nodeResult.quickReplies).toBeUndefined()
            expect(result.output.content).toBe('Test')
        })

        it('should default waitForResponse to false when not provided', async () => {
            const nodeData: INodeData = {
                id: 'test-node-default',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Test message',
                    textType: 'SIMPLE_TEXT'
                    // waitForResponse not provided - should default to false
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            const result = await nodeClass.run(nodeData, input, options)

            // Should NOT call interrupt when waitForResponse defaults to false
            expect(interrupt).not.toHaveBeenCalled()
            expect(result.output.content).toBe('Test message')
        })

        it('should include waitForResponse in input data', async () => {
            const nodeData: INodeData = {
                id: 'test-node-input-data',
                label: 'Unblu Text Message',
                name: 'unbluTextMessageAgentflow',
                type: 'UnbluTextMessage',
                baseClasses: ['UnbluTextMessage'],
                category: 'Chat Messages',
                version: 1.0,
                inputs: {
                    text: 'Test',
                    textType: 'SIMPLE_TEXT',
                    waitForResponse: true
                },
                inputParams: []
            }

            const options: ICommonObject = {}
            const input = { state: {}, messages: [] }

            ;(interrupt as any).mockReturnValue({ feedback: 'response' })

            const result = await nodeClass.run(nodeData, input, options)

            expect(result.input.waitForResponse).toBe(true)
        })
    })
})
