import { authPost } from '../../../helpers/auth'
import {
    createSubflowWithLLM,
    createParentFlowWithExecuteFlow,
    createOrchestratorStyleParentFlow,
    deleteFlows
} from '../../../helpers/agentflow-helpers'

/**
 * E2E tests for LLM nodes in subflows (ExecuteFlow nodes).
 *
 * This test suite verifies that LLM nodes work correctly when executed
 * inside a subflow that is called via an ExecuteFlow node from a parent flow.
 *
 * Uses Ollama with a small model (qwen2:1.5b) for real LLM testing.
 * If OPENAI_API_KEY is set, OpenAI is used for faster tests.
 *
 * @see packages/components/nodes/agentflow/LLM/LLM.ts
 * @see packages/server/src/utils/langgraph/nodes/nodeFactory.ts
 * @see packages/server/src/utils/langgraph/subgraph/subgraphBuilder.ts
 */
describe('LLM Node in Subflow', () => {
    const flowIds: string[] = []

    afterAll(async () => {
        await deleteFlows(flowIds)
    })

    function trackFlow(id: string): string {
        flowIds.push(id)
        return id
    }

    // =========================================================================
    // Direct LLM Execution Tests (Baseline)
    // =========================================================================

    describe('Direct LLM Execution (Baseline)', () => {
        it('should execute LLM node directly in a simple flow', async () => {
            const flowId = trackFlow(await createSubflowWithLLM('E2E - Direct LLM Flow'))

            const response = await authPost(`/api/v1/prediction/${flowId}`, {
                question: 'Say hello',
                streaming: false
            })

            console.log('Direct LLM Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text.length).toBeGreaterThan(0)
        }, 300000)
    })

    // =========================================================================
    // LLM in Subflow Tests
    // =========================================================================

    describe('LLM in Subflow via ExecuteFlow', () => {
        it('should execute LLM node in a subflow called via ExecuteFlow', async () => {
            const subflowId = trackFlow(await createSubflowWithLLM('E2E - LLM Subflow'))
            const parentId = trackFlow(await createParentFlowWithExecuteFlow('E2E - Parent with LLM Subflow', subflowId))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Say hello from subflow',
                streaming: false
            })

            console.log('LLM Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Parent received:')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 300000)

        it('should execute LLM node in subflow after orchestrator-style parent node', async () => {
            const subflowId = trackFlow(await createSubflowWithLLM('E2E - LLM Subflow for Orchestrator'))
            const parentId = trackFlow(await createOrchestratorStyleParentFlow('E2E - Orchestrator with LLM Subflow', subflowId))

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Process this request',
                streaming: false
            })

            console.log('Orchestrator LLM Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).toContain('Final result:')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 300000)
    })

    // =========================================================================
    // Nested Subflow Tests
    // =========================================================================

    describe('LLM in Nested Subflow', () => {
        it('should execute LLM node in a doubly-nested subflow', async () => {
            const innerSubflowId = trackFlow(await createSubflowWithLLM('E2E - Inner LLM Subflow'))
            const middleSubflowId = trackFlow(await createParentFlowWithExecuteFlow('E2E - Middle Subflow', innerSubflowId))
            const outerParentId = trackFlow(await createParentFlowWithExecuteFlow('E2E - Outer Parent', middleSubflowId))

            const response = await authPost(`/api/v1/prediction/${outerParentId}`, {
                question: 'Nested hello',
                streaming: false
            })

            console.log('Nested LLM Subflow Response:', {
                status: response.status,
                text: response.body?.text?.substring(0, 200),
                error: response.body?.message
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBeDefined()
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        }, 600000)
    })
})
