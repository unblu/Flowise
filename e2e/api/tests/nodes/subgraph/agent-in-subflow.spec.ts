import { authPost } from '../../../helpers/auth'
import {
    createSubflowWithAgent,
    createParentFlowWithExecuteFlow,
    createOrchestratorStyleParentFlow,
    deleteFlows,
    createFlowTracker,
    logResponse
} from '../../../helpers/agentflow-helpers'

/**
 * E2E tests for Agent nodes in subflows (ExecuteFlow nodes).
 *
 * This test suite verifies that Agent nodes work correctly when executed
 * inside a subflow that is called via an ExecuteFlow node from a parent flow.
 *
 * Agent nodes are more complex than LLM nodes - they support tool calling
 * and multi-step reasoning. This tests that the agent infrastructure
 * works correctly in nested subgraph contexts.
 *
 * Uses Ollama with a small model (qwen2:1.5b) for real agent testing.
 * If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 *
 * @see packages/components/nodes/agentflow/Agent/Agent.ts
 * @see packages/server/src/utils/langgraph/nodes/nodeFactory.ts
 * @see packages/server/src/utils/langgraph/subgraph/subgraphBuilder.ts
 */
describe('Agent Node in Subflow', () => {
    const { track, flowIds } = createFlowTracker()

    afterAll(async () => {
        await deleteFlows(flowIds)
    })

    // =========================================================================
    // Direct Agent Execution Tests (Baseline)
    // =========================================================================

    describe('Direct Agent Execution (Baseline)', () => {
        it('should execute Agent node directly in a simple flow', async () => {
            const flowId = track(await createSubflowWithAgent('E2E - Direct Agent Flow'))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            logResponse('Direct Agent', response)

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text.length).toBeGreaterThan(0)
        }, 300000)
    })

    // =========================================================================
    // Agent in Subflow Tests
    // =========================================================================

    describe('Agent in Subflow via ExecuteFlow', () => {
        it('should execute Agent node in a subflow called via ExecuteFlow', async () => {
            const subflowId = track(await createSubflowWithAgent('E2E - Agent Subflow'))
            const parentId = track(await createParentFlowWithExecuteFlow('E2E - Parent with Agent Subflow', subflowId))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Say hello from subflow',
                streaming: false
            })

            logResponse('Agent Subflow', response)

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Parent received:')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 300000)

        it('should execute Agent node in subflow after orchestrator-style parent node', async () => {
            const subflowId = track(await createSubflowWithAgent('E2E - Agent Subflow for Orchestrator'))
            const parentId = track(await createOrchestratorStyleParentFlow('E2E - Orchestrator with Agent Subflow', subflowId))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Process this request',
                streaming: false
            })

            logResponse('Orchestrator Agent Subflow', response)

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Final result:')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 300000)
    })

    // =========================================================================
    // Nested Subflow Tests
    // =========================================================================

    describe('Agent in Nested Subflow', () => {
        it('should execute Agent node in a doubly-nested subflow', async () => {
            const innerSubflowId = track(await createSubflowWithAgent('E2E - Inner Agent Subflow'))
            const middleSubflowId = track(await createParentFlowWithExecuteFlow('E2E - Middle Subflow', innerSubflowId))
            const outerParentId = track(await createParentFlowWithExecuteFlow('E2E - Outer Parent', middleSubflowId))

            const response = await authPost(`/api/v1/prediction/${outerParentId}`, {
                question: 'Nested hello',
                streaming: false
            })

            logResponse('Nested Agent Subflow', response)

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 600000)
    })
})
