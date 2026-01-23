import { authPost } from '../../../helpers/auth'
import {
    getLLMConfig,
    createStartNode,
    createDirectReplyNode,
    createExecuteFlowNode,
    createConditionNode,
    createConditionAgentNode,
    createEdge,
    createAgentFlow,
    createSubflowWithLLMPrompt,
    createStaticReplySubflow,
    deleteFlows,
    createFlowTracker,
    logResponse,
    FlowData
} from '../../../helpers/agentflow-helpers'

/**
 * E2E tests for multi-subflow routing workflows.
 *
 * This test suite covers complex scenarios combining:
 * - Condition node with chat_history/state checks
 * - ConditionAgent with LLM-based intent routing
 * - Multiple ExecuteFlow nodes routing to different LLM-containing subflows
 *
 * Test pattern (matching production workflow):
 * ```
 * Start → Condition (chat_history isEmpty?)
 *   ├── true (first message) → ExecuteFlow → Greeting Subflow (LLM)
 *   └── false → ConditionAgent (intent classification)
 *                 ├── "Domain A" → ExecuteFlow → Domain A Subflow (LLM)
 *                 └── "Other" → Static Reply
 * ```
 *
 * @see packages/components/nodes/agentflow/Condition/Condition.ts
 * @see packages/components/nodes/agentflow/ConditionAgent/ConditionAgent.ts
 * @see packages/components/nodes/agentflow/ExecuteFlow/ExecuteFlow.ts
 */
describe('Multi-Subflow Routing', () => {
    const { track, flowIds } = createFlowTracker()

    afterAll(async () => {
        await deleteFlows(flowIds)
    })

    // =========================================================================
    // Test: Condition routing to different LLM subflows
    // =========================================================================

    describe('Condition Node with Multiple LLM Subflows', () => {
        it('should route to different LLM subflows based on condition result', async () => {
            // Create two LLM subflows with different prompts
            const greetingSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - Greeting Subflow',
                    'You are a friendly greeter. Say hello and ask how you can help. Keep it short (1-2 sentences).'
                )
            )

            const helpSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - Help Subflow',
                    'You are a helpful assistant. Provide assistance based on the user request. Keep it short (1-2 sentences).'
                )
            )

            // Parent flow: Condition -> different ExecuteFlow nodes
            const flowData: FlowData = {
                nodes: [
                    createStartNode('startAgentflow_0', { x: 100, y: 150 }),
                    createConditionNode(
                        'conditionAgentflow_0',
                        { x: 300, y: 150 },
                        [{ type: 'string', value1: '{{question}}', operation: 'contains', value2: 'hello' }],
                        { label: 'Is Greeting?' }
                    ),
                    createExecuteFlowNode('executeFlowGreeting_0', { x: 550, y: 50 }, greetingSubflowId),
                    createExecuteFlowNode('executeFlowHelp_0', { x: 550, y: 250 }, helpSubflowId),
                    createDirectReplyNode('directReplyGreeting_0', { x: 800, y: 50 }, 'Greeting: {{executeFlowGreeting_0}}'),
                    createDirectReplyNode('directReplyHelp_0', { x: 800, y: 250 }, 'Help: {{executeFlowHelp_0}}')
                ],
                edges: [
                    createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'conditionAgentflow_0', 'edge-start-to-condition'),
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-0', 'executeFlowGreeting_0', 'edge-condition-to-greeting'),
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-1', 'executeFlowHelp_0', 'edge-condition-to-help'),
                    createEdge('executeFlowGreeting_0', 'executeFlowGreeting_0-output-executeFlowAgentflow', 'directReplyGreeting_0', 'edge-greeting-to-reply'),
                    createEdge('executeFlowHelp_0', 'executeFlowHelp_0-output-executeFlowAgentflow', 'directReplyHelp_0', 'edge-help-to-reply')
                ]
            }

            const parentId = track(await createAgentFlow('E2E - Condition Multi-Subflow Parent', flowData))

            // Test 1: Input contains "hello" -> should route to greeting subflow
            const greetingResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'hello there',
                streaming: false
            })

            logResponse('Condition -> Greeting Subflow', greetingResponse)

            expect(greetingResponse.status).toBe(200)
            expect(greetingResponse.body.text).toBeDefined()
            expect(greetingResponse.body.text).toContain('Greeting:')
            expect(greetingResponse.body.text).not.toContain('{{executeFlowGreeting_0}}')

            // Test 2: Input does NOT contain "hello" -> should route to help subflow
            const helpResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'I need assistance with my account',
                streaming: false
            })

            logResponse('Condition -> Help Subflow', helpResponse)

            expect(helpResponse.status).toBe(200)
            expect(helpResponse.body.text).toBeDefined()
            expect(helpResponse.body.text).toContain('Help:')
            expect(helpResponse.body.text).not.toContain('{{executeFlowHelp_0}}')
        }, 600000)
    })

    // =========================================================================
    // Test: ConditionAgent routing to different LLM subflows
    // =========================================================================

    describe('ConditionAgent with Multiple LLM Subflows', () => {
        it('should route to different LLM subflows based on LLM intent classification', async () => {
            const llmConfig = getLLMConfig()

            // Create domain-specific LLM subflows
            const bankingSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - Banking Subflow',
                    'You are a banking assistant specializing in bank cards. Answer briefly about cards, limits, or transactions.'
                )
            )

            const generalSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - General Subflow',
                    'You are a general assistant. Answer the question briefly and helpfully.'
                )
            )

            // Parent flow: ConditionAgent -> different ExecuteFlow nodes
            const flowData: FlowData = {
                nodes: [
                    createStartNode('startAgentflow_0', { x: 100, y: 150 }),
                    createConditionAgentNode(
                        'conditionAgentAgentflow_0',
                        { x: 300, y: 150 },
                        llmConfig,
                        [{ scenario: 'banking_cards' }, { scenario: 'general_question' }],
                        {
                            instructions: 'Classify if the user is asking about banking/cards or something else.',
                            label: 'Intent Router'
                        }
                    ),
                    createExecuteFlowNode('executeFlowBanking_0', { x: 550, y: 50 }, bankingSubflowId),
                    createExecuteFlowNode('executeFlowGeneral_0', { x: 550, y: 200 }, generalSubflowId),
                    createDirectReplyNode('directReplyElse_0', { x: 550, y: 350 }, 'ELSE: No matching intent'),
                    createDirectReplyNode('directReplyBanking_0', { x: 800, y: 50 }, 'Banking: {{executeFlowBanking_0}}'),
                    createDirectReplyNode('directReplyGeneral_0', { x: 800, y: 200 }, 'General: {{executeFlowGeneral_0}}')
                ],
                edges: [
                    createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'conditionAgentAgentflow_0', 'edge-start-to-conditionagent'),
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-0', 'executeFlowBanking_0', 'edge-conditionagent-to-banking'),
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-1', 'executeFlowGeneral_0', 'edge-conditionagent-to-general'),
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-2', 'directReplyElse_0', 'edge-conditionagent-to-else'),
                    createEdge('executeFlowBanking_0', 'executeFlowBanking_0-output-executeFlowAgentflow', 'directReplyBanking_0', 'edge-banking-to-reply'),
                    createEdge('executeFlowGeneral_0', 'executeFlowGeneral_0-output-executeFlowAgentflow', 'directReplyGeneral_0', 'edge-general-to-reply')
                ]
            }

            const parentId = track(await createAgentFlow('E2E - ConditionAgent Multi-Subflow Parent', flowData))

            // Test: Banking question -> should route to banking subflow
            const bankingResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'What is the daily limit on my debit card?',
                streaming: false
            })

            logResponse('ConditionAgent -> Banking Subflow', bankingResponse)

            expect(bankingResponse.status).toBe(200)
            expect(bankingResponse.body.text).toBeDefined()
            // Should contain result from one of the subflows (LLM classification may vary)
            expect(bankingResponse.body.text.length).toBeGreaterThan(0)
            expect(bankingResponse.body.text).not.toContain('{{executeFlow')
        }, 600000)
    })

    // =========================================================================
    // Test: Combined Condition + ConditionAgent with multiple LLM subflows
    // (The full scenario from the user's JSON files)
    // =========================================================================

    describe('Combined Condition and ConditionAgent Workflow', () => {
        it('should handle first message differently and route subsequent messages by intent', async () => {
            const llmConfig = getLLMConfig()

            // Create all subflows
            const greetingSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - First Message Greeting',
                    'You are a friendly greeter. Welcome the user and ask how you can help today. Keep it brief (1-2 sentences).'
                )
            )

            const bankingSubflowId = track(
                await createSubflowWithLLMPrompt(
                    'E2E - Banking Expert',
                    'You are a banking expert specializing in bank cards. Answer the question about cards, limits, or transactions. Keep it brief.'
                )
            )

            // Build the complex workflow:
            // Start -> Condition (simulated "first message" check via keyword)
            //   ├── "first" in question -> Greeting Subflow
            //   └── else -> ConditionAgent (Bankkarten vs Alles andere)
            //                 ├── Bankkarten -> Banking Subflow
            //                 └── Alles andere -> Static Reply

            const flowData: FlowData = {
                nodes: [
                    createStartNode('startAgentflow_0', { x: 100, y: 200 }),

                    // First level: Condition checking for "first message" simulation
                    createConditionNode(
                        'conditionAgentflow_0',
                        { x: 300, y: 200 },
                        [{ type: 'string', value1: '{{question}}', operation: 'contains', value2: 'first' }],
                        { label: 'Is First Message?' }
                    ),

                    // True branch: Greeting subflow
                    createExecuteFlowNode('executeFlowGreeting_0', { x: 550, y: 50 }, greetingSubflowId),
                    createDirectReplyNode('directReplyGreeting_0', { x: 800, y: 50 }, '{{executeFlowGreeting_0}}'),

                    // False branch: ConditionAgent for intent routing
                    createConditionAgentNode(
                        'conditionAgentAgentflow_0',
                        { x: 550, y: 300 },
                        llmConfig,
                        [{ scenario: 'Bankkarten' }, { scenario: 'Alles andere' }],
                        {
                            instructions: 'Classify if the user is asking about bank cards (Bankkarten) or something else (Alles andere).',
                            label: 'Intent: Bankkarten?'
                        }
                    ),

                    // Bankkarten branch: Banking subflow
                    createExecuteFlowNode('executeFlowBanking_0', { x: 800, y: 250 }, bankingSubflowId),
                    createDirectReplyNode('directReplyBanking_0', { x: 1050, y: 250 }, '{{executeFlowBanking_0}}'),

                    // Alles andere branch: Static reply
                    createDirectReplyNode('directReplyOther_0', { x: 800, y: 400 }, 'Sie haben andere Fragen? Bitte wenden Sie sich an unseren Support.'),

                    // Else branch for ConditionAgent (no match)
                    createDirectReplyNode('directReplyElse_0', { x: 800, y: 500 }, 'Intent nicht erkannt.')
                ],
                edges: [
                    // Start -> Condition
                    createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'conditionAgentflow_0', 'edge-start-to-condition'),

                    // Condition output 0 (true: contains "first") -> Greeting
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-0', 'executeFlowGreeting_0', 'edge-condition-to-greeting'),
                    createEdge('executeFlowGreeting_0', 'executeFlowGreeting_0-output-executeFlowAgentflow', 'directReplyGreeting_0', 'edge-greeting-to-reply'),

                    // Condition output 1 (else) -> ConditionAgent
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-1', 'conditionAgentAgentflow_0', 'edge-condition-to-conditionagent'),

                    // ConditionAgent output 0 (Bankkarten) -> Banking
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-0', 'executeFlowBanking_0', 'edge-conditionagent-to-banking'),
                    createEdge('executeFlowBanking_0', 'executeFlowBanking_0-output-executeFlowAgentflow', 'directReplyBanking_0', 'edge-banking-to-reply'),

                    // ConditionAgent output 1 (Alles andere) -> Static reply
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-1', 'directReplyOther_0', 'edge-conditionagent-to-other'),

                    // ConditionAgent output 2 (else/no match) -> Else reply
                    createEdge('conditionAgentAgentflow_0', 'conditionAgentAgentflow_0-output-2', 'directReplyElse_0', 'edge-conditionagent-to-else')
                ]
            }

            const parentId = track(await createAgentFlow('E2E - Combined Condition+ConditionAgent Workflow', flowData))

            // Test 1: "First message" -> should route to greeting subflow
            const firstMessageResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'This is my first time here',
                streaming: false
            })

            logResponse('Combined Workflow - First Message', firstMessageResponse)

            expect(firstMessageResponse.status).toBe(200)
            expect(firstMessageResponse.body.text).toBeDefined()
            expect(firstMessageResponse.body.text.length).toBeGreaterThan(0)
            expect(firstMessageResponse.body.text).not.toContain('{{executeFlow')

            // Test 2: Banking question -> should route through ConditionAgent to banking subflow
            const bankingResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Was ist das Limit meiner Bankkarte?',
                streaming: false
            })

            logResponse('Combined Workflow - Banking', bankingResponse)

            expect(bankingResponse.status).toBe(200)
            expect(bankingResponse.body.text).toBeDefined()
            expect(bankingResponse.body.text.length).toBeGreaterThan(0)
            expect(bankingResponse.body.text).not.toContain('{{executeFlow')

            // Test 3: General question -> should route to "other" static reply
            const otherResponse = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Wie ist das Wetter heute?',
                streaming: false
            })

            logResponse('Combined Workflow - Other', otherResponse)

            expect(otherResponse.status).toBe(200)
            expect(otherResponse.body.text).toBeDefined()
            expect(otherResponse.body.text.length).toBeGreaterThan(0)
        }, 900000) // 15 min timeout for multiple LLM calls
    })

    // =========================================================================
    // Test: Chat history based routing (simulated via state)
    // =========================================================================

    describe('State-Based Routing', () => {
        it('should handle isEmpty condition with chat_history variable', async () => {
            // This test verifies that the isEmpty operation works correctly
            // In production, chat_history would be populated by the system
            // Here we simulate with a custom state variable

            const greetingSubflowId = track(
                await createStaticReplySubflow('E2E - Empty History Greeting', 'Welcome! This is your first message.')
            )

            const continueSubflowId = track(
                await createStaticReplySubflow('E2E - Has History Continue', 'Welcome back! Continuing our conversation.')
            )

            // Flow with isEmpty check on question (simulating chat_history behavior)
            const flowData: FlowData = {
                nodes: [
                    createStartNode('startAgentflow_0', { x: 100, y: 150 }),
                    createConditionNode(
                        'conditionAgentflow_0',
                        { x: 300, y: 150 },
                        [{ type: 'string', value1: '{{question}}', operation: 'isEmpty' }],
                        { label: 'Is Empty?' }
                    ),
                    createExecuteFlowNode('executeFlowEmpty_0', { x: 550, y: 50 }, greetingSubflowId),
                    createExecuteFlowNode('executeFlowNotEmpty_0', { x: 550, y: 250 }, continueSubflowId),
                    createDirectReplyNode('directReplyEmpty_0', { x: 800, y: 50 }, 'Empty: {{executeFlowEmpty_0}}'),
                    createDirectReplyNode('directReplyNotEmpty_0', { x: 800, y: 250 }, 'NotEmpty: {{executeFlowNotEmpty_0}}')
                ],
                edges: [
                    createEdge('startAgentflow_0', 'startAgentflow_0-output-startAgentflow', 'conditionAgentflow_0', 'edge-start-to-condition'),
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-0', 'executeFlowEmpty_0', 'edge-condition-to-empty'),
                    createEdge('conditionAgentflow_0', 'conditionAgentflow_0-output-1', 'executeFlowNotEmpty_0', 'edge-condition-to-notempty'),
                    createEdge('executeFlowEmpty_0', 'executeFlowEmpty_0-output-executeFlowAgentflow', 'directReplyEmpty_0', 'edge-empty-to-reply'),
                    createEdge('executeFlowNotEmpty_0', 'executeFlowNotEmpty_0-output-executeFlowAgentflow', 'directReplyNotEmpty_0', 'edge-notempty-to-reply')
                ]
            }

            const parentId = track(await createAgentFlow('E2E - isEmpty Condition with Subflows', flowData))

            // Test: Non-empty input -> should route to "not empty" branch
            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Hello there!',
                streaming: false
            })

            logResponse('isEmpty Condition', response)

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('NotEmpty:')
            expect(response.body.text).toContain('Welcome back!')
        }, 300000)
    })
})
