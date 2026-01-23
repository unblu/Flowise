import { authPost, authDelete } from '../../../helpers/auth'

/**
 * E2E tests for template variable resolution in subflows.
 *
 * This test suite verifies that various template patterns are correctly
 * resolved when used in subflows called via ExecuteFlow nodes.
 *
 * Template patterns tested:
 * - {{nodeId}} - Simple node reference (output content)
 * - {{question}} - User input reference
 *
 * Note: State variable tests ({{state.variableName}}) are not included because
 * there is no SetVariable node in the agentflow category. State variables
 * can be set via CustomFunction nodes, but that adds complexity beyond
 * the scope of basic template resolution testing.
 *
 * @see packages/server/src/utils/langgraph/nodes/nodeFactory.ts (resolveVariables)
 * @see packages/server/src/utils/langgraph/subgraph/subgraphBuilder.ts
 */
describe('Template Resolution in Subflow', () => {
    const flowIds: string[] = []

    afterAll(async () => {
        // Clean up flows
        for (const id of flowIds) {
            await authDelete(`/api/v1/chatflows/${id}`).catch(() => {})
        }
    })

    // =========================================================================
    // Helper Functions
    // =========================================================================

    /**
     * Creates a simple subflow that echoes the question with a prefix
     */
    async function createSimpleEchoSubflow(name: string, prefix: string): Promise<string> {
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
                    id: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    position: { x: 350, y: 100 },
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
                            // Use {{question}} template to echo user input
                            directReplyMessage: `${prefix}: {{question}}`
                        }
                    }
                }
            ],
            edges: [
                {
                    source: 'startAgentflow_0',
                    sourceHandle: 'startAgentflow_0-output-startAgentflow',
                    target: 'directReplyAgentflow_0',
                    targetHandle: 'directReplyAgentflow_0',
                    type: 'agentFlow',
                    id: 'edge-start-to-reply'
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
            throw new Error(`Failed to create subflow: ${response.status} - ${JSON.stringify(response.body)}`)
        }

        flowIds.push(response.body.id)
        return response.body.id
    }

    /**
     * Creates a parent flow that calls a subflow and uses the result in a template
     */
    async function createParentFlowWithTemplate(
        name: string,
        subflowId: string,
        parentTemplate: string
    ): Promise<string> {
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
                        version: 2.0,
                        type: 'ExecuteFlow',
                        color: '#a3b18a',
                        baseClasses: ['ExecuteFlow'],
                        category: 'Flow Control',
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
                            directReplyMessage: parentTemplate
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
    // Basic Template Resolution Tests
    // =========================================================================

    describe('Basic Template Resolution', () => {
        it('should resolve {{question}} template in subflow', async () => {
            const subflowId = await createSimpleEchoSubflow('E2E - Echo Subflow', 'Subflow received')

            const response = await authPost(`/api/v1/prediction/${subflowId}`, {
                question: 'Hello World',
                streaming: false
            })

            console.log('Question Template Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBe('Subflow received: Hello World')
        })
    })

    // =========================================================================
    // ExecuteFlow Output Template Resolution
    // =========================================================================

    describe('ExecuteFlow Output Template Resolution', () => {
        it('should resolve {{executeFlowAgentflow_0}} with subflow output', async () => {
            const subflowId = await createSimpleEchoSubflow('E2E - Inner Echo', 'Inner')
            const parentId = await createParentFlowWithTemplate(
                'E2E - Parent with ExecuteFlow Template',
                subflowId,
                'Parent received: [{{executeFlowAgentflow_0}}]'
            )

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'TestMessage',
                streaming: false
            })

            console.log('ExecuteFlow Template Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBe('Parent received: [Inner: TestMessage]')
            // Ensure template was resolved
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        })

        it('should resolve multiple templates including ExecuteFlow output', async () => {
            const subflowId = await createSimpleEchoSubflow('E2E - Inner for Multi', 'SubResult')
            const parentId = await createParentFlowWithTemplate(
                'E2E - Multi Template Parent',
                subflowId,
                'Question: {{question}} | Subflow: {{executeFlowAgentflow_0}}'
            )

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'MyQuestion',
                streaming: false
            })

            console.log('Multi Template Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            expect(response.body.text).toBe('Question: MyQuestion | Subflow: SubResult: MyQuestion')
            expect(response.body.text).not.toContain('{{question}}')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        })
    })

    // =========================================================================
    // Nested Subflow Template Resolution
    // =========================================================================

    describe('Nested Subflow Template Resolution', () => {
        it('should resolve templates through multiple nesting levels', async () => {
            // Create: Outer -> Middle (ExecuteFlow) -> Inner (echo)
            const innerSubflowId = await createSimpleEchoSubflow('E2E - Innermost Echo', 'L3')
            const middleSubflowId = await createParentFlowWithTemplate(
                'E2E - Middle Layer',
                innerSubflowId,
                'L2[{{executeFlowAgentflow_0}}]'
            )
            const outerParentId = await createParentFlowWithTemplate(
                'E2E - Outer Layer',
                middleSubflowId,
                'L1[{{executeFlowAgentflow_0}}]'
            )

            const response = await authPost(`/api/v1/prediction/${outerParentId}`, {
                question: 'DeepTest',
                streaming: false
            })

            console.log('Nested Template Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            // Should show: L1[L2[L3: DeepTest]]
            expect(response.body.text).toBe('L1[L2[L3: DeepTest]]')
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        })
    })

    // =========================================================================
    // Edge Cases
    // =========================================================================

    describe('Edge Cases', () => {
        it('should handle empty subflow output gracefully', async () => {
            // Subflow that returns empty string
            const subflowId = await createSimpleEchoSubflow('E2E - Empty Echo', '')
            const parentId = await createParentFlowWithTemplate(
                'E2E - Empty Output Parent',
                subflowId,
                'Result: [{{executeFlowAgentflow_0}}]'
            )

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test',
                streaming: false
            })

            console.log('Empty Output Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            // Should resolve even if output is nearly empty
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        })

        it('should handle special characters in templates', async () => {
            const subflowId = await createSimpleEchoSubflow('E2E - Special Chars Sub', 'Result')
            const parentId = await createParentFlowWithTemplate(
                'E2E - Special Chars Parent',
                subflowId,
                'JSON: {"value": "{{executeFlowAgentflow_0}}"}'
            )

            const response = await authPost(`/api/v1/prediction/${parentId}`, {
                question: 'Test<>&"\'',
                streaming: false
            })

            console.log('Special Chars Response:', {
                status: response.status,
                text: response.body?.text
            })

            expect(response.status).toBe(200)
            expect(response.body.text).not.toContain('{{executeFlowAgentflow_0}}')
        })
    })
})
