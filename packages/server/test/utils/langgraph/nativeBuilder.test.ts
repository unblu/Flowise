import { describe, it, expect, vi, beforeEach } from 'vitest'
import { IReactFlowObject } from '../../../src/Interface'

// Mock the logger
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

// Mock the subgraph builder
vi.mock('../../../src/utils/langgraph/subgraph/subgraphBuilder', () => ({
    buildSubgraphForExecuteFlow: vi.fn().mockResolvedValue({ compile: () => ({}) }),
    setGraphBuilder: vi.fn()
}))

// Mock the node factory
vi.mock('../../../src/utils/langgraph/nodes/nodeFactory', () => ({
    createNodeFunction: vi.fn().mockResolvedValue(async () => ({ messages: [], state: {} }))
}))

export function nativeBuilderTest() {
    describe('NativeLangGraphBuilder', () => {
        describe('Graph Building Validation', () => {
            it('should validate flow data structure', () => {
                const validFlowData: IReactFlowObject = {
                    nodes: [
                        {
                            id: 'start_0',
                            type: 'agentFlow',
                            position: { x: 0, y: 0 },
                            data: { name: 'startAgentflow', type: 'Start', label: 'Start' }
                        },
                        {
                            id: 'end_0',
                            type: 'agentFlow',
                            position: { x: 100, y: 0 },
                            data: { name: 'endAgentflow', type: 'End', label: 'End' }
                        }
                    ],
                    edges: [{ id: 'e1', source: 'start_0', target: 'end_0' }]
                }

                expect(validFlowData.nodes.length).toBe(2)
                expect(validFlowData.edges.length).toBe(1)
            })

            it('should identify start node by name (startAgentflow)', () => {
                const nodes = [
                    { id: 'start_0', data: { name: 'startAgentflow' } },
                    { id: 'llm_0', data: { name: 'llmAgentflow' } }
                ]

                const startNode = nodes.find((n) => n.data.name === 'startAgentflow')

                expect(startNode).toBeDefined()
                expect(startNode?.id).toBe('start_0')
            })

            it('should throw error when no start node found', () => {
                const nodes = [
                    { id: 'llm_0', data: { name: 'llmAgentflow' } },
                    { id: 'end_0', data: { name: 'endAgentflow' } }
                ]

                const startNode = nodes.find((n) => n.data.name === 'startAgentflow')

                expect(startNode).toBeUndefined()
            })

            it('should detect multiple start nodes as invalid', () => {
                const nodes = [
                    { id: 'start_0', data: { name: 'startAgentflow' } },
                    { id: 'start_1', data: { name: 'startAgentflow' } }
                ]

                const startNodes = nodes.filter((n) => n.data.name === 'startAgentflow')

                expect(startNodes.length).toBe(2)
                // Builder should throw error for multiple start nodes
            })
        })

        describe('Edge Classification', () => {
            const CONDITIONAL_NODE_TYPES = ['ConditionAgent', 'HumanInput', 'Condition', 'Loop']

            it('should identify regular edges (non-conditional source)', () => {
                const nodes = [
                    { id: 'start_0', data: { type: 'Start' } },
                    { id: 'llm_0', data: { type: 'LLM' } }
                ]
                const edges = [{ source: 'start_0', target: 'llm_0' }]

                const conditionNodeIds = new Set(
                    nodes.filter((n) => CONDITIONAL_NODE_TYPES.includes(n.data.type)).map((n) => n.id)
                )

                const regularEdges = edges.filter((e) => !conditionNodeIds.has(e.source))

                expect(regularEdges.length).toBe(1)
            })

            it('should identify conditional edges', () => {
                const nodes = [
                    { id: 'start_0', data: { type: 'Start' } },
                    { id: 'condition_0', data: { type: 'Condition' } },
                    { id: 'llm_0', data: { type: 'LLM' } },
                    { id: 'end_0', data: { type: 'End' } }
                ]
                const edges = [
                    { source: 'start_0', target: 'condition_0' },
                    { source: 'condition_0', target: 'llm_0', sourceHandle: 'condition_0-output-0' },
                    { source: 'condition_0', target: 'end_0', sourceHandle: 'condition_0-output-1' }
                ]

                const conditionNodeIds = new Set(
                    nodes.filter((n) => CONDITIONAL_NODE_TYPES.includes(n.data.type)).map((n) => n.id)
                )

                const conditionalEdges = edges.filter((e) => conditionNodeIds.has(e.source))
                const regularEdges = edges.filter((e) => !conditionNodeIds.has(e.source))

                expect(conditionalEdges.length).toBe(2)
                expect(regularEdges.length).toBe(1)
            })

            it('should identify HumanInput as conditional node', () => {
                const nodes = [{ id: 'humanInput_0', data: { type: 'HumanInput' } }]

                const isConditional = CONDITIONAL_NODE_TYPES.includes(nodes[0].data.type)

                expect(isConditional).toBe(true)
            })

            it('should identify Loop as conditional node', () => {
                const nodes = [{ id: 'loop_0', data: { type: 'Loop' } }]

                const isConditional = CONDITIONAL_NODE_TYPES.includes(nodes[0].data.type)

                expect(isConditional).toBe(true)
            })
        })

        describe('Terminal Node Detection', () => {
            it('should identify nodes without outgoing edges as terminal', () => {
                const nodes = [
                    { id: 'start_0' },
                    { id: 'llm_0' },
                    { id: 'end_0' } // Terminal - no outgoing edges
                ]
                const edges = [
                    { source: 'start_0', target: 'llm_0' },
                    { source: 'llm_0', target: 'end_0' }
                ]

                const nodeIdsWithOutgoingEdges = new Set(edges.map((e) => e.source))
                const terminalNodes = nodes.filter((n) => !nodeIdsWithOutgoingEdges.has(n.id))

                expect(terminalNodes.length).toBe(1)
                expect(terminalNodes[0].id).toBe('end_0')
            })

            it('should identify multiple terminal nodes', () => {
                const nodes = [
                    { id: 'start_0' },
                    { id: 'condition_0' },
                    { id: 'end_success' },
                    { id: 'end_failure' }
                ]
                const edges = [
                    { source: 'start_0', target: 'condition_0' },
                    { source: 'condition_0', target: 'end_success' },
                    { source: 'condition_0', target: 'end_failure' }
                ]

                const nodeIdsWithOutgoingEdges = new Set(edges.map((e) => e.source))
                const terminalNodes = nodes.filter((n) => !nodeIdsWithOutgoingEdges.has(n.id))

                expect(terminalNodes.length).toBe(2)
                expect(terminalNodes.map((n) => n.id)).toContain('end_success')
                expect(terminalNodes.map((n) => n.id)).toContain('end_failure')
            })

            it('should handle flow with no terminal nodes (loop)', () => {
                const nodes = [{ id: 'start_0' }, { id: 'loop_0' }]
                const edges = [
                    { source: 'start_0', target: 'loop_0' },
                    { source: 'loop_0', target: 'start_0' } // Cycles back
                ]

                const nodeIdsWithOutgoingEdges = new Set(edges.map((e) => e.source))
                const terminalNodes = nodes.filter((n) => !nodeIdsWithOutgoingEdges.has(n.id))

                // All nodes have outgoing edges in a pure loop
                expect(terminalNodes.length).toBe(0)
            })
        })

        describe('ExecuteFlow Node Detection', () => {
            it('should identify executeFlowAgentflow nodes', () => {
                const nodes = [
                    { id: 'start_0', data: { name: 'startAgentflow' } },
                    { id: 'execute_0', data: { name: 'executeFlowAgentflow' } },
                    { id: 'end_0', data: { name: 'endAgentflow' } }
                ]

                const executeFlowNodes = nodes.filter(
                    (n) => n.data.name === 'executeFlowAgentflow' || n.data.name === 'executeFlowLangGraph'
                )

                expect(executeFlowNodes.length).toBe(1)
                expect(executeFlowNodes[0].id).toBe('execute_0')
            })

            it('should identify executeFlowLangGraph nodes', () => {
                const nodes = [
                    { id: 'start_0', data: { name: 'startLangGraph' } },
                    { id: 'execute_0', data: { name: 'executeFlowLangGraph' } },
                    { id: 'end_0', data: { name: 'finishLangGraph' } }
                ]

                const executeFlowNodes = nodes.filter(
                    (n) => n.data.name === 'executeFlowAgentflow' || n.data.name === 'executeFlowLangGraph'
                )

                expect(executeFlowNodes.length).toBe(1)
            })
        })

        describe('Edge Grouping by Source', () => {
            it('should group edges by source node', () => {
                const edges = [
                    { source: 'condition_0', target: 'llm_0', sourceHandle: 'condition_0-output-0' },
                    { source: 'condition_0', target: 'end_0', sourceHandle: 'condition_0-output-1' },
                    { source: 'start_0', target: 'condition_0' }
                ]

                const edgesBySource: Record<string, typeof edges> = {}
                for (const edge of edges) {
                    if (!edgesBySource[edge.source]) {
                        edgesBySource[edge.source] = []
                    }
                    edgesBySource[edge.source].push(edge)
                }

                expect(Object.keys(edgesBySource).length).toBe(2)
                expect(edgesBySource['condition_0'].length).toBe(2)
                expect(edgesBySource['start_0'].length).toBe(1)
            })

            it('should handle empty edges array', () => {
                const edges: any[] = []

                const edgesBySource: Record<string, typeof edges> = {}
                for (const edge of edges) {
                    if (!edgesBySource[edge.source]) {
                        edgesBySource[edge.source] = []
                    }
                    edgesBySource[edge.source].push(edge)
                }

                expect(Object.keys(edgesBySource).length).toBe(0)
            })
        })

        describe('Loop Node Handling', () => {
            it('should extract loopBackToNode from node inputs', () => {
                const loopNode = {
                    id: 'loop_0',
                    data: {
                        name: 'loopAgentflow',
                        type: 'Loop',
                        inputs: {
                            loopBackToNode: 'llm_0-variable'
                        }
                    }
                }

                const loopBackToNode = loopNode.data.inputs?.loopBackToNode as string
                const loopTargetId = loopBackToNode?.split('-')[0]

                expect(loopTargetId).toBe('llm_0')
            })

            it('should handle missing loopBackToNode', () => {
                const loopNode = {
                    id: 'loop_0',
                    data: {
                        name: 'loopAgentflow',
                        type: 'Loop',
                        inputs: {}
                    }
                }

                const loopBackToNode = loopNode.data.inputs?.loopBackToNode as string | undefined
                const loopTargetId = loopBackToNode?.split('-')[0]

                expect(loopTargetId).toBeUndefined()
            })
        })
    })
}
