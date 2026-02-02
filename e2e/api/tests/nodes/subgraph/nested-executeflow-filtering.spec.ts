import { authPost, authDelete } from '../../../helpers/auth'
import {
    createDialogBotStartNode,
    createExecuteFlowNode,
    createTextMessageNode,
    createFinishDialogNode,
    createEdge,
    FlowData
} from '../../../helpers/node-builders'

/**
 * E2E tests for ExecuteFlow node replacement behavior
 *
 * CONCEPT: ExecuteFlow nodes are "pointers" to other flows. During execution,
 * they should be COMPLETELY REPLACED by the subgraph they point to.
 * The ExecuteFlow node itself should NEVER appear in agentFlowExecutedData.
 *
 * Example:
 *   Before execution: Start → ExecuteFlow → End
 *   After execution:  Start → [Subgraph nodes...] → End
 *                            (ExecuteFlow disappears)
 *
 * BUG: Nested ExecuteFlow nodes (ExecuteFlow inside a subgraph) are NOT being
 * filtered out. They appear in the output with incorrect format (string instead
 * of object), which breaks frontend mapping.
 *
 * @see packages/server/src/utils/langgraph/streaming/nodeStatusStreamer.ts
 */
describe('ExecuteFlow Node Replacement', () => {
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

    async function createAgentFlow(name: string, flowData: FlowData): Promise<string> {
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
        return response.body.id
    }

    // =========================================================================
    // Test: Basic ExecuteFlow Replacement (Single Level)
    // =========================================================================

    describe('Basic ExecuteFlow Replacement (Single Level)', () => {
        /**
         * Flow structure:
         *
         * Parent Flow:
         *   DialogBotStart → ExecuteFlow_0 (calls Subflow) → TextMessage "Done"
         *
         * Subflow:
         *   DialogBotStart → FinishDialog (SOLVED)
         *
         * Expected in agentFlowExecutedData:
         * - DialogBotStart (parent, depth 0)
         * - DialogBotStart (subflow, depth 1)
         * - FinishDialog (subflow, depth 1) with FULL output object
         * - TextMessage "Done" (parent, depth 0)
         *
         * NOT expected:
         * - ExecuteFlow_0 (should be replaced by subgraph nodes)
         */

        let subflowId: string
        let parentFlowId: string

        beforeAll(async () => {
            // Create subflow with FinishDialog
            const subflowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }, {
                        label: 'Subflow Start'
                    }),
                    createFinishDialogNode('finishDialogAgentflow_0', { x: 350, y: 100 }, {
                        reason: 'SOLVED',
                        label: 'Finish Solved'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'finishDialogAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            subflowId = track(await createAgentFlow('E2E - Basic Subflow with FinishDialog', subflowData))

            // Create parent flow
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }, {
                        label: 'Parent Start'
                    }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, subflowId, {
                        label: 'Execute Subflow',
                        input: '{{question}}'
                    }),
                    createTextMessageNode('unbluTextMessageAgentflow_0', { x: 600, y: 100 }, {
                        text: 'Subflow completed: {{executeFlowAgentflow_0}}',
                        label: 'Parent Done'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    ),
                    createEdge(
                        'executeFlowAgentflow_0',
                        'executeFlowAgentflow_0-output-executeFlowAgentflow',
                        'unbluTextMessageAgentflow_0',
                        'edge-2'
                    )
                ]
            }
            parentFlowId = track(await createAgentFlow('E2E - Parent with ExecuteFlow', parentFlowData))
        })

        it('should NOT include ExecuteFlow node in output - it should be replaced by subgraph', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test basic replacement',
                streaming: false
            })

            expect(response.status).toBe(200)
            expect(response.body.agentFlowExecutedData).toBeDefined()

            const executedData = response.body.agentFlowExecutedData

            // ExecuteFlow nodes should NOT appear in output
            const executeFlowNodes = executedData.filter(
                (node: any) => node.data?.name === 'executeFlowAgentflow'
            )

            expect(executeFlowNodes.length).toBe(0)
        }, 120000)

        it('should include FinishDialog from subflow with correct depth and metadata', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test subgraph nodes',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            // FinishDialog should appear as a subgraph node
            const finishDialogNode = executedData.find(
                (node: any) => node.data?.name === 'finishDialogAgentflow'
            )

            expect(finishDialogNode).toBeDefined()
            expect(finishDialogNode.isSubgraphNode).toBe(true)
            expect(finishDialogNode.subgraphDepth).toBe(1)
            expect(finishDialogNode.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
            expect(finishDialogNode.subgraphFlowId).toBe(subflowId)
        }, 120000)

        it('should have FinishDialog output as object, not string', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test output format',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            const finishDialogNode = executedData.find(
                (node: any) => node.data?.name === 'finishDialogAgentflow'
            )

            expect(finishDialogNode).toBeDefined()

            // Output should be an object with proper structure, NOT a string
            const output = finishDialogNode.data?.output
            expect(output).toBeDefined()
            expect(typeof output).not.toBe('string')
            expect(typeof output).toBe('object')

            // Should have FinishDialog-specific fields
            expect(output.resultCode).toBe('SOLVED')
            expect(output.isFinished).toBe(true)
        }, 120000)
    })

    // =========================================================================
    // Test: Nested ExecuteFlow (Two Levels)
    // =========================================================================

    describe('Nested ExecuteFlow (Two Levels)', () => {
        /**
         * Flow structure - reproduces the exact bug scenario:
         *
         * Parent Flow (depth 0):
         *   DialogBotStart → ExecuteFlow_0 (calls Level 1 Subflow)
         *
         * Level 1 Subflow (depth 1):
         *   DialogBotStart → ExecuteFlow_0 (calls Level 2 Subflow) → TextMessage
         *
         * Level 2 Subflow (depth 2):
         *   DialogBotStart → FinishDialog (SOLVED)
         *
         * BUG: The nested ExecuteFlow_0 (from Level 1) appears in output with:
         *   - output: "string" instead of proper object
         *   - This breaks frontend mapping
         *
         * Expected: ONLY actual nodes (DialogBotStart, FinishDialog, TextMessage)
         *           NO ExecuteFlow nodes at any depth
         */

        let level2SubflowId: string
        let level1SubflowId: string
        let parentFlowId: string

        beforeAll(async () => {
            // Level 2 subflow (innermost) - contains FinishDialog
            const level2FlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }, {
                        label: 'Level 2 Start'
                    }),
                    createFinishDialogNode('finishDialogAgentflow_0', { x: 350, y: 100 }, {
                        reason: 'SOLVED',
                        label: 'Level 2 FinishDialog'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'finishDialogAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            level2SubflowId = track(await createAgentFlow('E2E - Nested Level 2', level2FlowData))

            // Level 1 subflow - contains ANOTHER ExecuteFlow (this is where the bug occurs)
            const level1FlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }, {
                        label: 'Level 1 Start'
                    }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, level2SubflowId, {
                        label: 'Execute Level 2',
                        input: '{{question}}'
                    }),
                    createTextMessageNode('unbluTextMessageAgentflow_0', { x: 600, y: 100 }, {
                        text: 'Level 1 completed',
                        label: 'Level 1 TextMessage'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    ),
                    createEdge(
                        'executeFlowAgentflow_0',
                        'executeFlowAgentflow_0-output-executeFlowAgentflow',
                        'unbluTextMessageAgentflow_0',
                        'edge-2'
                    )
                ]
            }
            level1SubflowId = track(await createAgentFlow('E2E - Nested Level 1', level1FlowData))

            // Parent flow
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }, {
                        label: 'Parent Start'
                    }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, level1SubflowId, {
                        label: 'Execute Level 1',
                        input: '{{question}}'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            parentFlowId = track(await createAgentFlow('E2E - Nested Parent', parentFlowData))
        })

        it('should NOT include ANY ExecuteFlow nodes at any depth', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test nested filtering',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            // Find ALL ExecuteFlow nodes (at any depth)
            const executeFlowNodes = executedData.filter(
                (node: any) => node.data?.name === 'executeFlowAgentflow'
            )

            // BUG: Currently returns 1 (the nested ExecuteFlow leaks through)
            // Expected: 0 (all ExecuteFlow nodes should be filtered)
            expect(executeFlowNodes.length).toBe(0)

            // Additional verification: no nodeId should start with 'executeFlowAgentflow'
            const executeFlowByNodeId = executedData.filter(
                (node: any) => node.nodeId?.startsWith('executeFlowAgentflow')
            )
            expect(executeFlowByNodeId.length).toBe(0)
        }, 120000)

        it('should have FinishDialog at depth 2 with object output (not string)', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test output format nested',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            // FinishDialog from Level 2 should appear
            const finishDialogNode = executedData.find(
                (node: any) => node.data?.name === 'finishDialogAgentflow'
            )

            expect(finishDialogNode).toBeDefined()
            expect(finishDialogNode.subgraphDepth).toBe(2)
            expect(finishDialogNode.subgraphFlowId).toBe(level2SubflowId)

            // CRITICAL: Output must be object, not string
            // BUG: If ExecuteFlow leaks through, its output is just a string
            const output = finishDialogNode.data?.output
            expect(typeof output).toBe('object')
            expect(output.resultCode).toBe('SOLVED')
        }, 120000)

        it('should have TextMessage at depth 1 with correct parent reference', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test depth 1 nodes',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            // TextMessage from Level 1 should appear at depth 1
            const textMessageNode = executedData.find(
                (node: any) =>
                    node.data?.name === 'unbluTextMessageAgentflow' &&
                    node.subgraphDepth === 1
            )

            expect(textMessageNode).toBeDefined()
            expect(textMessageNode.nodeLabel).toBe('Level 1 TextMessage')
            expect(textMessageNode.parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
            expect(textMessageNode.subgraphFlowId).toBe(level1SubflowId)
        }, 120000)

        it('should NOT have duplicate FinishDialog results (once in node, once in ExecuteFlow)', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test no duplicates',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            // Count how many nodes have FinishDialog-like output
            const nodesWithFinishOutput = executedData.filter((node: any) => {
                const output = node.data?.output
                if (!output) return false

                // Check if output looks like FinishDialog result
                if (typeof output === 'object' && output.resultCode) return true
                if (typeof output === 'string' && output.includes('resolved')) return true

                return false
            })

            // Should only be 1 (the actual FinishDialog node)
            // BUG: If ExecuteFlow leaks through, this would be 2
            expect(nodesWithFinishOutput.length).toBe(1)
            expect(nodesWithFinishOutput[0].data?.name).toBe('finishDialogAgentflow')
        }, 120000)
    })

    // =========================================================================
    // Test: Three-Level Deep Nesting
    // =========================================================================

    describe('Three-Level Deep Nesting', () => {
        /**
         * Tests that ExecuteFlow filtering works at ANY depth:
         * Parent → ExecuteFlow → ExecuteFlow → ExecuteFlow → FinishDialog
         *          (depth 1)     (depth 2)     (depth 3)     (depth 3)
         *
         * All 3 ExecuteFlow nodes should be filtered out.
         */

        let level3SubflowId: string
        let level2SubflowId: string
        let level1SubflowId: string
        let parentFlowId: string

        beforeAll(async () => {
            // Level 3 (innermost)
            const level3FlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }),
                    createFinishDialogNode('finishDialogAgentflow_0', { x: 350, y: 100 }, {
                        reason: 'SOLVED',
                        label: 'Deepest FinishDialog'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'finishDialogAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            level3SubflowId = track(await createAgentFlow('E2E - Deep Level 3', level3FlowData))

            // Level 2
            const level2FlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, level3SubflowId, {
                        label: 'Call Level 3'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            level2SubflowId = track(await createAgentFlow('E2E - Deep Level 2', level2FlowData))

            // Level 1
            const level1FlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, level2SubflowId, {
                        label: 'Call Level 2'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            level1SubflowId = track(await createAgentFlow('E2E - Deep Level 1', level1FlowData))

            // Parent
            const parentFlowData: FlowData = {
                nodes: [
                    createDialogBotStartNode('unbluBotStartAgentflow_0', { x: 100, y: 100 }),
                    createExecuteFlowNode('executeFlowAgentflow_0', { x: 350, y: 100 }, level1SubflowId, {
                        label: 'Call Level 1'
                    })
                ],
                edges: [
                    createEdge(
                        'unbluBotStartAgentflow_0',
                        'unbluBotStartAgentflow_0-output-unbluBotStartAgentflow',
                        'executeFlowAgentflow_0',
                        'edge-1'
                    )
                ]
            }
            parentFlowId = track(await createAgentFlow('E2E - Deep Parent', parentFlowData))
        })

        it('should filter ALL ExecuteFlow nodes at 3 levels deep', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test 3 levels',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            const executeFlowNodes = executedData.filter(
                (node: any) => node.data?.name === 'executeFlowAgentflow'
            )

            // BUG: Currently returns 2 (depth 1 and depth 2 leak through)
            // Expected: 0
            expect(executeFlowNodes.length).toBe(0)
        }, 180000)

        it('should have FinishDialog at subgraphDepth 3', async () => {
            const response = await authPost(`/api/v1/prediction/${parentFlowId}`, {
                question: 'test depth 3',
                streaming: false
            })

            expect(response.status).toBe(200)
            const executedData = response.body.agentFlowExecutedData

            const finishDialogNode = executedData.find(
                (node: any) => node.data?.name === 'finishDialogAgentflow'
            )

            expect(finishDialogNode).toBeDefined()
            expect(finishDialogNode.subgraphDepth).toBe(3)
            expect(finishDialogNode.isSubgraphNode).toBe(true)

            // Output should still be proper object
            expect(typeof finishDialogNode.data?.output).toBe('object')
        }, 180000)
    })
})
