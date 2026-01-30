import { authPost, authPut, authGet, authDelete } from '../../helpers/auth'
import {
    createDialogBotStartNode,
    createConditionAgentNode,
    createTextMessageNode,
    createEdge,
    FlowData,
    LLMModelConfig
} from '../../helpers/node-builders'

/**
 * E2E tests for edge sanitization when updating chatflows via API.
 *
 * Tests verify that orphaned edges (edges pointing to deleted scenario outputs)
 * are automatically removed when a chatflow is updated.
 *
 * This is a defense-in-depth mechanism:
 * - The UI handles edge updates during scenario deletion
 * - The API sanitizes edges as a safety net for API clients
 *
 * @see packages/server/src/services/chatflows/index.ts - sanitizeFlowDataEdges
 * @see https://gitlab.uops.cloud/unblu/main/software-components/public-components/aria-orchestrator/-/issues/51
 */
describe('Edge Sanitization', () => {
    const flowIds: string[] = []

    const track = (id: string) => {
        flowIds.push(id)
        return id
    }

    afterAll(async () => {
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // Minimal LLM config for testing (doesn't need actual LLM call)
    function getMinimalLLMConfig(): LLMModelConfig {
        return {
            model: 'chatOllama',
            modelConfig: {
                baseUrl: 'http://localhost:11434',
                modelName: 'qwen2:1.5b',
                temperature: 0.1
            }
        }
    }

    /**
     * Helper to create a flow with ConditionAgent and multiple scenarios
     */
    function createFlowWithScenarios(
        nodeId: string,
        scenarios: Array<{ scenario: string }>,
        edgeTargets: Array<{ nodeId: string; outputIndex: number }>
    ): FlowData {
        const config = getMinimalLLMConfig()

        const nodes = [
            createDialogBotStartNode('start_0', { x: 100, y: 100 }),
            createConditionAgentNode(nodeId, { x: 350, y: 100 }, config, scenarios, {
                instructions: 'Test classification',
                input: '{{question}}'
            }),
            // Create text message nodes for each edge target
            ...edgeTargets.map((target, idx) =>
                createTextMessageNode(target.nodeId, { x: 600, y: idx * 100 }, {
                    text: `Output ${target.outputIndex}`
                })
            )
        ]

        const edges = [
            createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', nodeId, 'edge-start'),
            // Create edges from condition agent to text message nodes
            ...edgeTargets.map((target, idx) =>
                createEdge(nodeId, `${nodeId}-output-${target.outputIndex}`, target.nodeId, `edge-${idx}`)
            )
        ]

        return { nodes, edges }
    }

    describe('Orphaned Edge Removal on Update', () => {
        it('should remove edges pointing to non-existent scenario outputs when scenarios are reduced', async () => {
            // Create a flow with 3 scenarios (outputs 0, 1, 2) + else (output 3)
            const initialFlowData = createFlowWithScenarios(
                'conditionAgent_0',
                [{ scenario: 'A' }, { scenario: 'B' }, { scenario: 'C' }],
                [
                    { nodeId: 'text_0', outputIndex: 0 },
                    { nodeId: 'text_1', outputIndex: 1 },
                    { nodeId: 'text_2', outputIndex: 2 },
                    { nodeId: 'text_3', outputIndex: 3 } // Else branch
                ]
            )

            // Create the flow
            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Edge Sanitization Test',
                type: 'AGENTFLOW',
                deployed: false,
                flowData: JSON.stringify(initialFlowData)
            })
            expect(createResponse.status).toBe(200)
            const flowId = track(createResponse.body.id)

            // Verify initial state: all edges should be valid (start + 4 condition outputs = 5)
            const initialGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const initialParsed = JSON.parse(initialGet.body.flowData)
            const initialEdgeCount = initialParsed.edges.length

            // Now update to only 1 scenario (outputs 0) + else (output 1)
            // But keep the OLD edges pointing to outputs 2 and 3 (which are now invalid)
            const config = getMinimalLLMConfig()
            const updatedNodes = [
                createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                createConditionAgentNode('conditionAgent_0', { x: 350, y: 100 }, config, [{ scenario: 'A' }], {
                    instructions: 'Test classification',
                    input: '{{question}}'
                }),
                createTextMessageNode('text_0', { x: 600, y: 0 }, { text: 'Output 0' }),
                createTextMessageNode('text_1', { x: 600, y: 100 }, { text: 'Output 1' }),
                createTextMessageNode('text_2', { x: 600, y: 200 }, { text: 'Output 2' }),
                createTextMessageNode('text_3', { x: 600, y: 300 }, { text: 'Output 3' })
            ]

            // Deliberately include orphaned edges (pointing to outputs 2 and 3)
            const updatedEdges = [
                createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-start'),
                createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'text_0', 'edge-0'),
                createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'text_1', 'edge-1'), // Now the else branch
                createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'text_2', 'edge-2'), // ORPHANED!
                createEdge('conditionAgent_0', 'conditionAgent_0-output-3', 'text_3', 'edge-3') // ORPHANED!
            ]

            const updatedFlowData: FlowData = {
                nodes: updatedNodes,
                edges: updatedEdges
            }

            // Update the flow
            const updateResponse = await authPut(`/api/v1/chatflows/${flowId}`, {
                flowData: JSON.stringify(updatedFlowData)
            })
            expect(updateResponse.status).toBe(200)

            // Verify that orphaned edges were removed
            const finalGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const finalParsed = JSON.parse(finalGet.body.flowData)

            // With 1 scenario, max valid index is 1 (scenario 0 + else at 1)
            // Edges to output-2 and output-3 should be removed
            // Should only have 3 edges: start + output-0 + output-1 (else)
            expect(finalParsed.edges.length).toBe(3)

            // Verify the remaining edges are correct
            const edgeSourceHandles = finalParsed.edges.map((e: any) => e.sourceHandle).sort()
            expect(edgeSourceHandles).toContain('start_0-output-unbluBotStartAgentflow')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-0')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-1')
            expect(edgeSourceHandles).not.toContain('conditionAgent_0-output-2')
            expect(edgeSourceHandles).not.toContain('conditionAgent_0-output-3')

            // Verify that the update actually removed edges (not just that we started with fewer)
            expect(initialEdgeCount).toBeGreaterThanOrEqual(finalParsed.edges.length)
        })

        it('should preserve valid edges when no orphaned edges exist', async () => {
            // Create a flow with 2 scenarios (outputs 0, 1) + else (output 2)
            const flowData = createFlowWithScenarios(
                'conditionAgent_0',
                [{ scenario: 'A' }, { scenario: 'B' }],
                [
                    { nodeId: 'text_0', outputIndex: 0 },
                    { nodeId: 'text_1', outputIndex: 1 },
                    { nodeId: 'text_2', outputIndex: 2 } // Else branch
                ]
            )

            // Create the flow
            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Edge Sanitization Preserve Valid',
                type: 'AGENTFLOW',
                deployed: false,
                flowData: JSON.stringify(flowData)
            })
            expect(createResponse.status).toBe(200)
            const flowId = track(createResponse.body.id)

            // Get initial edge count
            const initialGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const initialParsed = JSON.parse(initialGet.body.flowData)
            const initialEdgeCount = initialParsed.edges.length

            // Update with same valid edges
            const updateResponse = await authPut(`/api/v1/chatflows/${flowId}`, {
                flowData: JSON.stringify(flowData)
            })
            expect(updateResponse.status).toBe(200)

            // Verify edges are preserved (same count as before update)
            const finalGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const finalParsed = JSON.parse(finalGet.body.flowData)
            expect(finalParsed.edges.length).toBe(initialEdgeCount)

            // Verify the expected edges exist
            const edgeSourceHandles = finalParsed.edges.map((e: any) => e.sourceHandle)
            expect(edgeSourceHandles).toContain('start_0-output-unbluBotStartAgentflow')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-0')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-1')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-2')
        })

        it('should handle flow with no condition nodes (no sanitization needed)', async () => {
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createTextMessageNode('text_0', { x: 350, y: 100 }, { text: 'Hello' })
                ],
                edges: [createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'text_0', 'edge-1')]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Edge Sanitization No Condition',
                type: 'AGENTFLOW',
                deployed: false,
                flowData: JSON.stringify(flowData)
            })
            expect(createResponse.status).toBe(200)
            const flowId = track(createResponse.body.id)

            // Update should work without issues
            const updateResponse = await authPut(`/api/v1/chatflows/${flowId}`, {
                flowData: JSON.stringify(flowData)
            })
            expect(updateResponse.status).toBe(200)

            const finalGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const finalParsed = JSON.parse(finalGet.body.flowData)
            expect(finalParsed.edges.length).toBe(1)
        })

        it('should remove orphaned edges when scenarios are significantly reduced', async () => {
            // Create a flow with 2 scenarios (outputs 0, 1) + else (output 2)
            const initialFlowData = createFlowWithScenarios(
                'conditionAgent_0',
                [{ scenario: 'A' }, { scenario: 'B' }],
                [
                    { nodeId: 'text_0', outputIndex: 0 },
                    { nodeId: 'text_1', outputIndex: 1 },
                    { nodeId: 'text_2', outputIndex: 2 }
                ]
            )

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Edge Sanitization Remove Orphans',
                type: 'AGENTFLOW',
                deployed: false,
                flowData: JSON.stringify(initialFlowData)
            })
            expect(createResponse.status).toBe(200)
            const flowId = track(createResponse.body.id)

            // Update with 0 scenarios
            // With 0 scenarios, max valid index is 0 (only else at index 0)
            // Edges to output-1 and output-2 should be removed
            const config = getMinimalLLMConfig()
            const updatedNodes = [
                createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                createConditionAgentNode('conditionAgent_0', { x: 350, y: 100 }, config, [], {
                    instructions: 'Test',
                    input: '{{question}}'
                }),
                createTextMessageNode('text_0', { x: 600, y: 0 }, { text: 'Output 0' }),
                createTextMessageNode('text_1', { x: 600, y: 100 }, { text: 'Output 1' }),
                createTextMessageNode('text_2', { x: 600, y: 200 }, { text: 'Output 2' })
            ]

            // Include edges that will become orphaned
            const updatedEdges = [
                createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-start'),
                createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'text_0', 'edge-0'), // Valid (else)
                createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'text_1', 'edge-1'), // ORPHANED!
                createEdge('conditionAgent_0', 'conditionAgent_0-output-2', 'text_2', 'edge-2') // ORPHANED!
            ]

            const updateResponse = await authPut(`/api/v1/chatflows/${flowId}`, {
                flowData: JSON.stringify({ nodes: updatedNodes, edges: updatedEdges })
            })
            expect(updateResponse.status).toBe(200)

            // Verify orphaned edges were removed
            const finalGet = await authGet(`/api/v1/chatflows/${flowId}`)
            const finalParsed = JSON.parse(finalGet.body.flowData)

            // Should have: start edge + output-0 (else) = 2 edges
            const edgeSourceHandles = finalParsed.edges.map((e: any) => e.sourceHandle)
            expect(edgeSourceHandles).toContain('start_0-output-unbluBotStartAgentflow')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-0')
            expect(edgeSourceHandles).not.toContain('conditionAgent_0-output-1')
            expect(edgeSourceHandles).not.toContain('conditionAgent_0-output-2')
        })
    })

    describe('Edge Sanitization on Create', () => {
        it('should sanitize edges when creating a flow with invalid edge references', async () => {
            // Create a flow with edges pointing to non-existent outputs from the start
            // 1 scenario means valid outputs are: 0 (scenario A), 1 (else)
            // Output 5 is invalid and should be removed
            const config = getMinimalLLMConfig()
            const flowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('start_0', { x: 100, y: 100 }),
                    createConditionAgentNode('conditionAgent_0', { x: 350, y: 100 }, config, [{ scenario: 'A' }], {
                        instructions: 'Test',
                        input: '{{question}}'
                    }),
                    createTextMessageNode('text_0', { x: 600, y: 0 }, { text: 'Valid' }),
                    createTextMessageNode('text_1', { x: 600, y: 100 }, { text: 'Else' }),
                    createTextMessageNode('text_2', { x: 600, y: 200 }, { text: 'Invalid' })
                ],
                edges: [
                    createEdge('start_0', 'start_0-output-unbluBotStartAgentflow', 'conditionAgent_0', 'edge-start'),
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-0', 'text_0', 'edge-0'), // Valid (scenario A)
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-1', 'text_1', 'edge-1'), // Valid (else)
                    createEdge('conditionAgent_0', 'conditionAgent_0-output-5', 'text_2', 'edge-5') // INVALID!
                ]
            }

            const createResponse = await authPost('/api/v1/chatflows', {
                name: 'E2E - Edge Sanitization On Create',
                type: 'AGENTFLOW',
                deployed: false,
                flowData: JSON.stringify(flowData)
            })
            expect(createResponse.status).toBe(200)
            const flowId = track(createResponse.body.id)

            // Verify the invalid edge was removed
            const getResponse = await authGet(`/api/v1/chatflows/${flowId}`)
            const parsedFlowData = JSON.parse(getResponse.body.flowData)

            // The invalid edge (output-5) should be removed
            const edgeSourceHandles = parsedFlowData.edges.map((e: any) => e.sourceHandle)
            expect(edgeSourceHandles).not.toContain('conditionAgent_0-output-5')

            // Valid edges should still exist
            expect(edgeSourceHandles).toContain('start_0-output-unbluBotStartAgentflow')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-0')
            expect(edgeSourceHandles).toContain('conditionAgent_0-output-1')
        })
    })
})
