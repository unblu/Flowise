import { authPost, authDelete } from '../../../helpers/auth'

/**
 * Comprehensive E2E tests for Unblu TextMessage Node.
 *
 * Tests all configuration options:
 * - text: Message content
 * - textType: SIMPLE_TEXT | MARKDOWN
 * - waitForResponse: boolean
 * - quickReplies: array of quick reply buttons (max 13)
 * - fallbackText: optional fallback for push notifications
 * - locale: optional BCP 47 language tag
 *
 * @see packages/components/nodes/agentflow/UnbluMessages/TextMessage/TextMessage.ts
 */
describe('Unblu TextMessage Node - All Options', () => {
    const flowIds: string[] = []

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    interface TextMessageOptions {
        text: string
        textType?: 'SIMPLE_TEXT' | 'MARKDOWN'
        waitForResponse?: boolean
        quickReplies?: Array<{ text: string }>
        fallbackText?: string
        locale?: string
    }

    /**
     * Creates a flow: UnbluBotStart -> UnbluTextMessage
     */
    async function createTextMessageFlow(name: string, options: TextMessageOptions): Promise<string> {
        const {
            text,
            textType = 'SIMPLE_TEXT',
            waitForResponse = false,
            quickReplies,
            fallbackText,
            locale
        } = options

        const inputs: Record<string, any> = {
            text,
            textType,
            waitForResponse
        }

        if (quickReplies) {
            inputs.quickReplies = quickReplies
        }
        if (fallbackText) {
            inputs.fallbackText = fallbackText
        }
        if (locale) {
            inputs.locale = locale
        }

        const flowData = {
            nodes: [
                {
                    id: 'unbluBotStartAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'unbluBotStartAgentflow_0',
                        label: 'Unblu Bot Start',
                        name: 'unbluBotStartAgentflow',
                        version: 1.0,
                        type: 'UnbluBotStart',
                        color: '#00A6B4',
                        hideInput: true,
                        baseClasses: ['UnbluBotStart'],
                        category: 'Unblu',
                        inputs: {},
                        outputAnchors: [
                            {
                                id: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                                label: 'Unblu Bot Start',
                                name: 'unbluBotStartAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'unbluTextMessageAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 400, y: 100 },
                    data: {
                        id: 'unbluTextMessageAgentflow_0',
                        label: 'Unblu Text Message',
                        name: 'unbluTextMessageAgentflow',
                        version: 1.0,
                        type: 'UnbluTextMessage',
                        color: '#00A6B4',
                        hideOutput: !waitForResponse,
                        baseClasses: ['UnbluTextMessage'],
                        category: 'Unblu Messages',
                        inputs,
                        outputAnchors: [
                            {
                                id: 'unbluTextMessageAgentflow_0-output-next',
                                label: 'Next',
                                name: 'next'
                            }
                        ]
                    }
                }
            ],
            edges: [
                {
                    source: 'unbluBotStartAgentflow_0',
                    sourceHandle: 'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                    target: 'unbluTextMessageAgentflow_0',
                    targetHandle: 'unbluTextMessageAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-textmessage'
                }
            ]
        }

        const response = await authPost('/api/v1/chatflows', {
            name,
            type: 'AGENTFLOW',
            deployed: true,
            isPublic: false,
            flowData: JSON.stringify(flowData)
        })

        if (response.status !== 200 && response.status !== 201) {
            throw new Error(`Failed to create flow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Executes a flow and returns the response
     */
    async function executeFlow(flowId: string, question: string = 'Test') {
        return authPost(`/api/v1/prediction/${flowId}`, {
            question,
            streaming: false
        })
    }

    /**
     * Resumes an interrupted flow using the chatId
     *
     * The API expects:
     * - chatId: The chat session ID from the interrupt response
     * - humanInput: { type: 'proceed'|'reject', feedback?: string }
     * - question: Can be empty string for simple proceed/reject
     */
    async function resumeFlow(
        flowId: string,
        chatId: string,
        action: 'proceed' | 'reject' | string,
        feedback?: string
    ) {
        return authPost(`/api/v1/prediction/${flowId}`, {
            question: feedback || '',
            chatId,
            humanInput: {
                type: action,
                ...(feedback && { feedback })
            },
            streaming: false
        })
    }

    /**
     * Finds the TextMessage node in executedData
     */
    function findTextMessageNode(executedData: any[]): any {
        return executedData?.find(
            (item: any) =>
                item.nodeId === 'unbluTextMessageAgentflow_0' ||
                item.data?.name === 'unbluTextMessageAgentflow'
        )
    }

    /**
     * Gets nodeResult from executed node
     */
    function getNodeResult(executedData: any[]): any {
        const node = findTextMessageNode(executedData)
        return node?.data?.output?.nodeResult
    }

    // =========================================================================
    // 1. Text Type Tests
    // =========================================================================

    describe('Text Type Options', () => {
        it('should use SIMPLE_TEXT by default', async () => {
            const flowId = await createTextMessageFlow('E2E - TextType Default', {
                text: 'Simple text message'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult).toBeDefined()
            expect(nodeResult.$_type).toBe('TextPostMessageData')
            expect(nodeResult.type).toBe('TEXT')
            expect(nodeResult.textType).toBe('SIMPLE_TEXT')
            expect(nodeResult.text).toBe('Simple text message')
        })

        it('should support MARKDOWN text type', async () => {
            const markdownText = '# Heading\n\n**Bold** and *italic* text\n\n- List item 1\n- List item 2'
            const flowId = await createTextMessageFlow('E2E - TextType Markdown', {
                text: markdownText,
                textType: 'MARKDOWN'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult).toBeDefined()
            expect(nodeResult.textType).toBe('MARKDOWN')
            expect(nodeResult.text).toBe(markdownText)
        })

        it('should handle empty text', async () => {
            const flowId = await createTextMessageFlow('E2E - Empty Text', {
                text: ''
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult).toBeDefined()
            expect(nodeResult.text).toBe('')
        })

        it('should handle long text content', async () => {
            const longText = 'A'.repeat(5000)
            const flowId = await createTextMessageFlow('E2E - Long Text', {
                text: longText
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult).toBeDefined()
            expect(nodeResult.text).toBe(longText)
            expect(nodeResult.text.length).toBe(5000)
        })

        it('should handle special characters and unicode', async () => {
            const specialText = 'Emoji: 👋🎉 | German: äöüß | French: éèê | Symbols: @#$%^&*()'
            const flowId = await createTextMessageFlow('E2E - Special Characters', {
                text: specialText
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.text).toBe(specialText)
        })
    })

    // =========================================================================
    // 2. Quick Replies Tests
    // =========================================================================

    describe('Quick Replies Options', () => {
        it('should work without quick replies', async () => {
            const flowId = await createTextMessageFlow('E2E - No QuickReplies', {
                text: 'Message without quick replies'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult).toBeDefined()
            expect(nodeResult.quickReplies).toBeUndefined()
        })

        it('should include single quick reply', async () => {
            const flowId = await createTextMessageFlow('E2E - Single QuickReply', {
                text: 'Choose an option',
                quickReplies: [{ text: 'OK' }]
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.quickReplies).toBeDefined()
            expect(nodeResult.quickReplies).toHaveLength(1)
            expect(nodeResult.quickReplies[0].$_type).toBe('QuickReply')
            expect(nodeResult.quickReplies[0].text).toBe('OK')
        })

        it('should include multiple quick replies', async () => {
            const quickReplies = [
                { text: 'Yes' },
                { text: 'No' },
                { text: 'Maybe' }
            ]
            const flowId = await createTextMessageFlow('E2E - Multiple QuickReplies', {
                text: 'What do you think?',
                quickReplies
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.quickReplies).toHaveLength(3)
            expect(nodeResult.quickReplies[0].text).toBe('Yes')
            expect(nodeResult.quickReplies[1].text).toBe('No')
            expect(nodeResult.quickReplies[2].text).toBe('Maybe')
        })

        it('should support maximum 13 quick replies', async () => {
            const quickReplies = Array.from({ length: 13 }, (_, i) => ({
                text: `Option ${i + 1}`
            }))
            const flowId = await createTextMessageFlow('E2E - Max QuickReplies', {
                text: 'Select from many options',
                quickReplies
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.quickReplies).toHaveLength(13)
            expect(nodeResult.quickReplies[0].text).toBe('Option 1')
            expect(nodeResult.quickReplies[12].text).toBe('Option 13')
        })

        it('should truncate quick replies exceeding 13', async () => {
            const quickReplies = Array.from({ length: 20 }, (_, i) => ({
                text: `Option ${i + 1}`
            }))
            const flowId = await createTextMessageFlow('E2E - Truncate QuickReplies', {
                text: 'Too many options',
                quickReplies
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            // Should be truncated to max 13
            expect(nodeResult.quickReplies).toHaveLength(13)
            expect(nodeResult.quickReplies[12].text).toBe('Option 13')
        })

        it('should display quick replies without waiting (waitForResponse=false)', async () => {
            const flowId = await createTextMessageFlow('E2E - QuickReplies NoWait', {
                text: 'Quick suggestions',
                quickReplies: [{ text: 'Suggestion 1' }, { text: 'Suggestion 2' }],
                waitForResponse: false
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBeFalsy()

            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)
            expect(nodeResult.quickReplies).toHaveLength(2)

            const node = findTextMessageNode(response.body.agentFlowExecutedData)
            expect(node.status).toBe('FINISHED')
        })
    })

    // =========================================================================
    // 3. Wait For Response Tests
    // =========================================================================

    describe('Wait For Response', () => {
        it('should complete immediately when waitForResponse=false', async () => {
            const flowId = await createTextMessageFlow('E2E - NoWait', {
                text: 'Immediate message',
                waitForResponse: false
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBeFalsy()

            const node = findTextMessageNode(response.body.agentFlowExecutedData)
            expect(node.status).toBe('FINISHED')
        })

        it('should interrupt when waitForResponse=true', async () => {
            const flowId = await createTextMessageFlow('E2E - Wait', {
                text: 'Please respond',
                waitForResponse: true
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)
            expect(response.body.humanInputAction).toBeDefined()
            expect(response.body.chatId).toBeDefined()

            const node = findTextMessageNode(response.body.agentFlowExecutedData)
            expect(node.status).toBe('STOPPED')
        })

        it('should show quick replies as buttons in humanInputAction when interrupted', async () => {
            const flowId = await createTextMessageFlow('E2E - Wait with QuickReplies', {
                text: 'Choose wisely',
                waitForResponse: true,
                quickReplies: [
                    { text: 'Option A' },
                    { text: 'Option B' }
                ]
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)

            const { humanInputAction } = response.body
            expect(humanInputAction).toBeDefined()
            expect(humanInputAction.elements).toBeDefined()
            expect(humanInputAction.elements).toHaveLength(2)
            expect(humanInputAction.elements[0].type).toBe('agentflowv2-quickreply-button')
            expect(humanInputAction.elements[0].label).toBe('Option A')
            expect(humanInputAction.elements[1].label).toBe('Option B')

            expect(humanInputAction.data.description).toBe('Choose wisely')
            expect(humanInputAction.data.enableFeedback).toBe(true)
        })

        it('should resume flow after user provides text feedback', async () => {
            const flowId = await createTextMessageFlow('E2E - Resume Text', {
                text: 'What is your name?',
                waitForResponse: true
            })

            // Initial execution - should interrupt
            const initialResponse = await executeFlow(flowId)
            expect(initialResponse.body.isInterrupted).toBe(true)

            const { chatId } = initialResponse.body

            // Resume with user feedback
            const resumeResponse = await resumeFlow(flowId, chatId, 'proceed', 'My name is Alice')

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()

            // Verify the response includes the user's input
            const nodeResult = getNodeResult(resumeResponse.body.agentFlowExecutedData)
            expect(nodeResult.userResponse).toBe('My name is Alice')
        })

        it('should resume flow after user selects quick reply', async () => {
            const flowId = await createTextMessageFlow('E2E - Resume QuickReply', {
                text: 'Select your preference',
                waitForResponse: true,
                quickReplies: [
                    { text: 'Coffee' },
                    { text: 'Tea' }
                ]
            })

            // Initial execution
            const initialResponse = await executeFlow(flowId)
            expect(initialResponse.body.isInterrupted).toBe(true)

            const { chatId } = initialResponse.body

            // Resume with quick reply selection (feedback contains the selected text)
            const resumeResponse = await resumeFlow(flowId, chatId, 'proceed', 'Coffee')

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()

            const nodeResult = getNodeResult(resumeResponse.body.agentFlowExecutedData)
            expect(nodeResult.userResponse).toBe('Coffee')
        })
    })

    // =========================================================================
    // 4. Optional Fields Tests
    // =========================================================================

    describe('Optional Fields', () => {
        it('should include fallbackText when provided', async () => {
            const flowId = await createTextMessageFlow('E2E - FallbackText', {
                text: '# Welcome!\n\nThis is **markdown** content.',
                textType: 'MARKDOWN',
                fallbackText: 'Welcome! This is plain text fallback.'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.fallbackText).toBe('Welcome! This is plain text fallback.')
            expect(nodeResult.textType).toBe('MARKDOWN')
        })

        it('should include locale when provided', async () => {
            const flowId = await createTextMessageFlow('E2E - Locale', {
                text: 'Guten Tag! Wie kann ich Ihnen helfen?',
                locale: 'de-CH'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.locale).toBe('de-CH')
        })

        it('should include both fallbackText and locale', async () => {
            const flowId = await createTextMessageFlow('E2E - AllOptional', {
                text: 'Bonjour le monde!',
                textType: 'SIMPLE_TEXT',
                fallbackText: 'Hello world!',
                locale: 'fr-FR'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.text).toBe('Bonjour le monde!')
            expect(nodeResult.fallbackText).toBe('Hello world!')
            expect(nodeResult.locale).toBe('fr-FR')
        })

        it('should not include optional fields when not provided', async () => {
            const flowId = await createTextMessageFlow('E2E - NoOptional', {
                text: 'Basic message'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.fallbackText).toBeUndefined()
            expect(nodeResult.locale).toBeUndefined()
        })
    })

    // =========================================================================
    // 5. Combined Options Tests
    // =========================================================================

    describe('Combined Options', () => {
        it('should work with all options combined (no wait)', async () => {
            const flowId = await createTextMessageFlow('E2E - AllOptions NoWait', {
                text: '# Welcome!\n\nPlease select an option:',
                textType: 'MARKDOWN',
                waitForResponse: false,
                quickReplies: [
                    { text: 'Get Started' },
                    { text: 'Learn More' },
                    { text: 'Contact Us' }
                ],
                fallbackText: 'Welcome! Please select an option.',
                locale: 'en-US'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBeFalsy()

            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.$_type).toBe('TextPostMessageData')
            expect(nodeResult.type).toBe('TEXT')
            expect(nodeResult.textType).toBe('MARKDOWN')
            expect(nodeResult.text).toContain('# Welcome!')
            expect(nodeResult.quickReplies).toHaveLength(3)
            expect(nodeResult.fallbackText).toBe('Welcome! Please select an option.')
            expect(nodeResult.locale).toBe('en-US')
        })

        it('should work with all options combined (with wait)', async () => {
            const flowId = await createTextMessageFlow('E2E - AllOptions Wait', {
                text: '**Wichtige Frage:**\n\nMöchten Sie fortfahren?',
                textType: 'MARKDOWN',
                waitForResponse: true,
                quickReplies: [
                    { text: 'Ja' },
                    { text: 'Nein' }
                ],
                fallbackText: 'Wichtige Frage: Möchten Sie fortfahren?',
                locale: 'de-DE'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)

            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            expect(nodeResult.textType).toBe('MARKDOWN')
            expect(nodeResult.quickReplies).toHaveLength(2)
            expect(nodeResult.fallbackText).toBe('Wichtige Frage: Möchten Sie fortfahren?')
            expect(nodeResult.locale).toBe('de-DE')

            // Verify humanInputAction
            const { humanInputAction } = response.body
            expect(humanInputAction.elements[0].label).toBe('Ja')
            expect(humanInputAction.elements[1].label).toBe('Nein')
        })

        it('should preserve all data through resume flow', async () => {
            const flowId = await createTextMessageFlow('E2E - AllOptions Resume', {
                text: 'Complete test with all options',
                textType: 'MARKDOWN',
                waitForResponse: true,
                quickReplies: [{ text: 'Continue' }],
                fallbackText: 'Complete test',
                locale: 'en-GB'
            })

            // Initial
            const initialResponse = await executeFlow(flowId)
            expect(initialResponse.body.isInterrupted).toBe(true)

            // Resume
            const resumeResponse = await resumeFlow(
                flowId,
                initialResponse.body.chatId,
                'proceed',
                'User selected continue'
            )

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()

            const nodeResult = getNodeResult(resumeResponse.body.agentFlowExecutedData)

            // All original data should be preserved
            expect(nodeResult.textType).toBe('MARKDOWN')
            expect(nodeResult.fallbackText).toBe('Complete test')
            expect(nodeResult.locale).toBe('en-GB')
            expect(nodeResult.quickReplies).toHaveLength(1)

            // Plus the user response
            expect(nodeResult.userResponse).toBe('User selected continue')
        })
    })

    // =========================================================================
    // 6. Output Structure Tests
    // =========================================================================

    describe('Output Structure', () => {
        it('should return correct TextPostMessageData structure', async () => {
            const flowId = await createTextMessageFlow('E2E - Structure', {
                text: 'Test message',
                textType: 'SIMPLE_TEXT'
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)
            const nodeResult = getNodeResult(response.body.agentFlowExecutedData)

            // Verify exact structure per Unblu API spec
            expect(nodeResult).toMatchObject({
                $_type: 'TextPostMessageData',
                type: 'TEXT',
                text: 'Test message',
                textType: 'SIMPLE_TEXT'
            })
        })

        it('should return content in output for flow continuation', async () => {
            const flowId = await createTextMessageFlow('E2E - Output Content', {
                text: 'Message content here',
                waitForResponse: false
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)

            const node = findTextMessageNode(response.body.agentFlowExecutedData)
            expect(node.data.output).toBeDefined()
            expect(node.data.output.content).toBe('Message content here')
            expect(node.data.output.nodeResult).toBeDefined()
        })

        it('should include userResponse in output after resume', async () => {
            const flowId = await createTextMessageFlow('E2E - UserResponse Output', {
                text: 'Enter your input',
                waitForResponse: true
            })

            const initial = await executeFlow(flowId)
            const resume = await resumeFlow(flowId, initial.body.chatId, 'proceed', 'User typed this')

            expect(resume.status).toBe(200)

            const node = findTextMessageNode(resume.body.agentFlowExecutedData)

            // After resume, the content should be the user's response
            expect(node.data.output.content).toBe('User typed this')
            expect(node.data.output.nodeResult.userResponse).toBe('User typed this')
        })
    })

    // =========================================================================
    // 7. Chat History Tests
    // =========================================================================

    describe('Chat History', () => {
        it('should add AI message to chat history (no wait)', async () => {
            const flowId = await createTextMessageFlow('E2E - ChatHistory NoWait', {
                text: 'Hello from the bot',
                waitForResponse: false
            })

            const response = await executeFlow(flowId)

            expect(response.status).toBe(200)

            // The response should include the message
            expect(response.body.text).toBe('Hello from the bot')
        })

        it('should add both AI and Human messages to chat history after resume', async () => {
            const flowId = await createTextMessageFlow('E2E - ChatHistory Resume', {
                text: 'Bot asks a question',
                waitForResponse: true
            })

            const initial = await executeFlow(flowId)
            const resume = await resumeFlow(flowId, initial.body.chatId, 'proceed', 'User answers')

            expect(resume.status).toBe(200)

            // After resume, the conversation should include both messages
            // The final output reflects the user's answer
            expect(resume.body.text).toBeDefined()
        })
    })
})
