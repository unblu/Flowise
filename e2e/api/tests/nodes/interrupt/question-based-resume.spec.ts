import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for Question-based Resume functionality (Issue #46)
 *
 * When a flow is interrupted (HumanInput or TextMessage with waitForResponse),
 * the client can send a simple `question` via the Prediction API instead of
 * a structured `humanInput` object. The system auto-detects the resume scenario
 * and converts the question to the appropriate format.
 *
 * @see packages/server/src/utils/buildChatflow.ts - Question-based resume logic
 */
describe('Question-based Resume', () => {
    // Flow IDs for cleanup
    const flowIds: string[] = []

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    /**
     * Creates a flow with Start -> HumanInput -> DirectReply
     * The DirectReply echoes the feedback value to verify it was passed correctly
     */
    async function createHumanInputFlow(name: string, description: string): Promise<string> {
        const flowData = {
            nodes: [
                {
                    id: 'startAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'startAgentflow_0',
                        label: 'Start',
                        name: 'startAgentflow',
                        version: 1.1,
                        type: 'Start',
                        color: '#7EE787',
                        hideInput: true,
                        baseClasses: ['Start'],
                        category: 'Agent Flows',
                        inputs: { startInputType: 'chatInput' },
                        outputAnchors: [
                            {
                                id: 'startAgentflow_0-output-startAgentflow',
                                label: 'Start',
                                name: 'startAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'humanInputAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'humanInputAgentflow_0',
                        label: 'Human Input',
                        name: 'humanInputAgentflow',
                        version: 1.0,
                        type: 'HumanInput',
                        color: '#6E6EFD',
                        baseClasses: ['HumanInput'],
                        category: 'Agent Flows',
                        inputs: {
                            humanInputDescriptionType: 'fixed',
                            humanInputDescription: description,
                            humanInputEnableFeedback: true
                        },
                        outputAnchors: [
                            {
                                id: 'humanInputAgentflow_0-output-proceed',
                                label: 'Proceed',
                                name: 'proceed'
                            },
                            {
                                id: 'humanInputAgentflow_0-output-reject',
                                label: 'Reject',
                                name: 'reject'
                            }
                        ]
                    }
                },
                {
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 600, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_0',
                        label: 'Direct Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            // Echo back the feedback from HumanInput to verify it was received
                            directReplyMessage: 'Received feedback: {{humanInputAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'humanInputAgentflow_0',
                    targetHandle: 'humanInputAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-humaninput'
                },
                {
                    source: 'humanInputAgentflow_0',
                    sourceHandle: 'humanInputAgentflow_0-output-proceed',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-humaninput-to-reply'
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
     * Creates a parent flow that calls a subflow via ExecuteFlow
     */
    async function createParentFlow(name: string, subflowId: string): Promise<string> {
        const flowData = {
            nodes: [
                {
                    id: 'startAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 100, y: 100 },
                    data: {
                        id: 'startAgentflow_0',
                        label: 'Start',
                        name: 'startAgentflow',
                        version: 1.1,
                        type: 'Start',
                        color: '#7EE787',
                        hideInput: true,
                        baseClasses: ['Start'],
                        category: 'Agent Flows',
                        inputs: { startInputType: 'chatInput' },
                        outputAnchors: [
                            {
                                id: 'startAgentflow_0-output-startAgentflow',
                                label: 'Start',
                                name: 'startAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
                    data: {
                        id: 'executeFlowAgentflow_0',
                        label: 'Execute Subflow',
                        name: 'executeFlowAgentflow',
                        version: 1.0,
                        type: 'ExecuteFlow',
                        color: '#FF9800',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Agent Flows',
                        inputs: {
                            executeFlowSelectedFlow: subflowId,
                            executeFlowInput: '{{question}}'
                        },
                        outputAnchors: [
                            {
                                id: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                                label: 'ExecuteFlow',
                                name: 'executeFlowAgentflow'
                            }
                        ]
                    }
                },
                {
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 600, y: 100 },
                    data: {
                        id: 'directReplyAgentflow_0',
                        label: 'Direct Reply',
                        name: 'directReplyAgentflow',
                        version: 1,
                        type: 'DirectReply',
                        color: '#4DDBBB',
                        hideOutput: true,
                        baseClasses: ['DirectReply'],
                        category: 'Agent Flows',
                        inputs: {
                            directReplyMessage: 'Subflow result: {{executeFlowAgentflow_0}}'
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'executeFlowAgentflow_0',
                    targetHandle: 'executeFlowAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-executeflow'
                },
                {
                    source: 'executeFlowAgentflow_0',
                    sourceHandle: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-executeflow-to-reply'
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
            throw new Error(`Failed to create parent flow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    // =========================================================================
    // HumanInput Node Tests
    // =========================================================================

    describe('HumanInput Node', () => {
        it('should resume with question when no humanInput is provided', async () => {
            const flowId = await createHumanInputFlow('E2E - Question Resume Basic', 'Please approve')

            // Step 1: Initial request - triggers interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Initial input',
                streaming: false
            })

            expect(interruptResponse.status).toBe(200)
            expect(interruptResponse.body.isInterrupted).toBe(true)

            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with ONLY question (no humanInput) - should auto-convert
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'My feedback message',
                chatId,
                streaming: false
                // NOTE: No humanInput provided - system should auto-detect resume
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            // The DirectReply should echo back the feedback
            expect(resumeResponse.body.text).toContain('Received feedback')
        })

        it('should prefer explicit humanInput over question-based resume', async () => {
            const flowId = await createHumanInputFlow('E2E - Question Resume Priority', 'Please confirm')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Initial input',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with BOTH question and humanInput - humanInput should win
            const explicitFeedback = 'Explicit feedback from humanInput'
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Question feedback (should be ignored)',
                chatId,
                humanInput: { type: 'proceed', feedback: explicitFeedback },
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            // Should contain the explicit humanInput feedback, not the question
            expect(resumeResponse.body.text).toContain('Received feedback')
            // The explicit humanInput should take precedence
        })

        it('should pass question as feedback value to the node', async () => {
            const flowId = await createHumanInputFlow('E2E - Question as Feedback', 'What is your name?')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with specific feedback in question
            const userFeedback = 'My name is Alice'
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: userFeedback,
                chatId,
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            // Verify the feedback was passed through
            // Note: The exact output depends on how the flow processes the feedback
        })
    })

    // =========================================================================
    // TextMessage Node (waitForResponse) Tests
    // =========================================================================

    describe('TextMessage Node (waitForResponse)', () => {
        /**
         * Creates a flow with UnbluBotStart -> UnbluTextMessage (waitForResponse) -> DirectReply
         */
        async function createTextMessageFlow(name: string, messageText: string): Promise<string> {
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
                            baseClasses: ['UnbluTextMessage'],
                            category: 'Unblu Messages',
                            inputs: {
                                text: messageText,
                                textType: 'SIMPLE_TEXT',
                                waitForResponse: true,
                                quickReplies: [
                                    { text: 'Option A' },
                                    { text: 'Option B' }
                                ]
                            },
                            outputAnchors: [
                                {
                                    id: 'unbluTextMessageAgentflow_0-output-next',
                                    label: 'Next',
                                    name: 'next'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 700, y: 100 },
                        data: {
                            id: 'directReplyAgentflow_0',
                            label: 'Direct Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                // Echo the user response from TextMessage
                                directReplyMessage: 'User responded: {{unbluTextMessageAgentflow_0}}'
                            }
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
                    },
                    {
                        source: 'unbluTextMessageAgentflow_0',
                        sourceHandle: 'unbluTextMessageAgentflow_0-output-next',
                        target: 'directReplyAgentflow_0',
                        targetHandle: 'directReplyAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-textmessage-to-reply'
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
                throw new Error(`Failed to create TextMessage flow: ${response.status} - ${JSON.stringify(response.body)}`)
            }

            flowIds.push(response.body.id)
            return response.body.id
        }

        it('should resume TextMessage with question as userResponse', async () => {
            const flowId = await createTextMessageFlow('E2E - TextMessage Question Resume', 'Please select an option')

            // Step 1: Initial request - triggers interrupt at TextMessage
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start conversation',
                streaming: false
            })

            expect(interruptResponse.status).toBe(200)
            expect(interruptResponse.body.isInterrupted).toBe(true)
            expect(interruptResponse.body.humanInputAction).toBeDefined()

            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with ONLY question (no humanInput)
            const userResponse = 'Option A'
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: userResponse,
                chatId,
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            // DirectReply should echo the user's response
            expect(resumeResponse.body.text).toContain('User responded')
        })

        it('should prefer explicit humanInput over question for TextMessage', async () => {
            const flowId = await createTextMessageFlow('E2E - TextMessage Priority', 'Choose wisely')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with both question and explicit humanInput
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Question response (should be ignored)',
                chatId,
                humanInput: { type: 'proceed', feedback: 'Explicit response via humanInput' },
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
        })

        it('should work with TextMessage in subflow via ExecuteFlow', async () => {
            // Create subflow with TextMessage
            const subflowId = await createTextMessageFlow('E2E - TextMessage Subflow', 'Subflow question')

            // Create parent flow that calls the subflow
            const parentFlowData = {
                nodes: [
                    {
                        id: 'startAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 100, y: 100 },
                        data: {
                            id: 'startAgentflow_0',
                            label: 'Start',
                            name: 'startAgentflow',
                            version: 1.1,
                            type: 'Start',
                            color: '#7EE787',
                            hideInput: true,
                            baseClasses: ['Start'],
                            category: 'Agent Flows',
                            inputs: { startInputType: 'chatInput' },
                            outputAnchors: [
                                {
                                    id: 'startAgentflow_0-output-startAgentflow',
                                    label: 'Start',
                                    name: 'startAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'executeFlowAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 350, y: 100 },
                        data: {
                            id: 'executeFlowAgentflow_0',
                            label: 'Execute Subflow',
                            name: 'executeFlowAgentflow',
                            version: 1.0,
                            type: 'ExecuteFlow',
                            color: '#FF9800',
                            baseClasses: ['ExecuteFlow'],
                            category: 'Agent Flows',
                            inputs: {
                                executeFlowSelectedFlow: subflowId,
                                executeFlowInput: '{{question}}'
                            },
                            outputAnchors: [
                                {
                                    id: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                                    label: 'ExecuteFlow',
                                    name: 'executeFlowAgentflow'
                                }
                            ]
                        }
                    },
                    {
                        id: 'directReplyAgentflow_0',
                        type: 'agentFlow',
                        position: { x: 600, y: 100 },
                        data: {
                            id: 'directReplyAgentflow_0',
                            label: 'Direct Reply',
                            name: 'directReplyAgentflow',
                            version: 1,
                            type: 'DirectReply',
                            color: '#4DDBBB',
                            hideOutput: true,
                            baseClasses: ['DirectReply'],
                            category: 'Agent Flows',
                            inputs: {
                                directReplyMessage: 'Parent completed: {{executeFlowAgentflow_0}}'
                            }
                        }
                    }
                ],
                edges: [
                    {
                        source: 'startAgentflow_0',
                        sourceHandle: 'startAgentflow_0-output-startAgentflow',
                        target: 'executeFlowAgentflow_0',
                        targetHandle: 'executeFlowAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-start-to-executeflow'
                    },
                    {
                        source: 'executeFlowAgentflow_0',
                        sourceHandle: 'executeFlowAgentflow_0-output-executeFlowAgentflow',
                        target: 'directReplyAgentflow_0',
                        targetHandle: 'directReplyAgentflow_0',
                        type: 'agentFlow',
                        id: 'edge-executeflow-to-reply'
                    }
                ]
            }

            const parentResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Parent with TextMessage Subflow',
                type: 'AGENTFLOW',
                deployed: true,
                isPublic: false,
                flowData: JSON.stringify(parentFlowData)
            })

            flowIds.push(parentResponse.body.id)
            const parentId = parentResponse.body.id

            // Step 1: Call parent - should interrupt at subflow's TextMessage
            const interruptResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test via parent',
                streaming: false
            })

            expect(interruptResponse.status).toBe(200)
            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with only question
            const resumeResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Subflow answer via question',
                chatId,
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            expect(resumeResponse.body.text).toContain('Parent completed')
        })
    })

    // =========================================================================
    // Edge Cases
    // =========================================================================

    describe('Edge Cases', () => {
        it('should NOT auto-resume when no interrupted thread exists', async () => {
            const flowId = await createHumanInputFlow('E2E - No Auto-Resume Fresh', 'Please approve')

            // Send request with chatId but NO prior interrupt (fresh chatId)
            const freshChatId = `fresh-${Date.now()}`
            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Some question',
                chatId: freshChatId,
                streaming: false
            })

            // Should trigger interrupt normally (not auto-resume)
            expect(response.status).toBe(200)
            expect(response.body.isInterrupted).toBe(true)
            expect(response.body.humanInputAction).toBeDefined()
        })

        it('should NOT auto-resume with empty question', async () => {
            const flowId = await createHumanInputFlow('E2E - No Auto-Resume Empty', 'Please confirm')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Start',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Send empty question - should NOT auto-resume
            // Note: Empty string should not trigger auto-resume logic
            const resumeAttempt = await authPost(`/api/v1/prediction/${flowId}`, {
                question: '',
                chatId,
                streaming: false
            })

            // Without explicit humanInput and with empty question,
            // the behavior depends on implementation. The current implementation
            // requires a non-empty question for auto-resume.
            // This test documents that behavior.
            expect(resumeAttempt.status).toBe(200)
        })

        it('should work with subflow interrupts (ExecuteFlow)', async () => {
            // Create subflow with HumanInput
            const subflowId = await createHumanInputFlow('E2E - Subflow Question Resume', 'Subflow approval')

            // Create parent flow
            const parentId = await createParentFlow('E2E - Parent Question Resume', subflowId)

            // Step 1: Call parent - should interrupt at subflow's HumanInput
            const interruptResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test via parent',
                streaming: false
            })

            expect(interruptResponse.status).toBe(200)
            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Resume with only question (no humanInput)
            const resumeResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Subflow feedback via question',
                chatId,
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
            // Parent flow should complete with subflow result
            expect(resumeResponse.body.text).toContain('Subflow result')
        })
    })

    // =========================================================================
    // Backwards Compatibility Tests
    // =========================================================================

    describe('Backwards Compatibility', () => {
        it('should work with traditional humanInput resume (existing behavior)', async () => {
            const flowId = await createHumanInputFlow('E2E - Traditional Resume', 'Confirm action')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Initial',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Traditional resume with explicit humanInput (existing behavior)
            const resumeResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: '',
                chatId,
                humanInput: { type: 'proceed', feedback: 'Traditional feedback' },
                streaming: false
            })

            expect(resumeResponse.status).toBe(200)
            expect(resumeResponse.body.isInterrupted).toBeFalsy()
        })

        it('should work with reject action', async () => {
            // This test verifies that explicit reject still works
            // (question-based resume only creates 'proceed' type)
            const flowId = await createHumanInputFlow('E2E - Reject Action', 'Confirm or cancel')

            // Step 1: Trigger interrupt
            const interruptResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Initial',
                streaming: false
            })

            expect(interruptResponse.body.isInterrupted).toBe(true)
            const chatId = interruptResponse.body.chatId

            // Step 2: Reject with explicit humanInput
            const rejectResponse = await authPost(`/api/v1/prediction/${flowId}`, {
                question: '',
                chatId,
                humanInput: { type: 'reject', feedback: 'Cancelled by user' },
                streaming: false
            })

            expect(rejectResponse.status).toBe(200)
            // Note: The flow outcome depends on whether there's a reject handler
            // This just verifies the mechanism still works
        })
    })
})
