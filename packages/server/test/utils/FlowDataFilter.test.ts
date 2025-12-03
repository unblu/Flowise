import { describe, it, expect } from 'vitest'
import { FlowDataFilter, UI_ONLY_NODE_NAMES } from '../../src/utils/langgraph/FlowDataFilter'
import { IReactFlowObject } from '../../src/Interface'

export function flowDataFilterTest() {
describe('FlowDataFilter', () => {
    describe('constructor', () => {
        it('should initialize with default UI-only node names', () => {
            const filter = new FlowDataFilter()
            const filteredNames = filter.getFilteredNodeNames()

            expect(filteredNames).toContain('stickyNoteAgentflow')
            expect(filteredNames.length).toBe(UI_ONLY_NODE_NAMES.length)
        })

        it('should accept additional node names to filter', () => {
            const filter = new FlowDataFilter({
                additionalNodeNames: ['customUINode']
            })
            const filteredNames = filter.getFilteredNodeNames()

            expect(filteredNames).toContain('stickyNoteAgentflow')
            expect(filteredNames).toContain('customUINode')
            expect(filteredNames.length).toBe(UI_ONLY_NODE_NAMES.length + 1)
        })

        it('should allow disabling logging', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            expect(filter).toBeDefined()
        })
    })

    describe('shouldFilterNode', () => {
        it('should return true for UI-only node names', () => {
            const filter = new FlowDataFilter()

            expect(filter.shouldFilterNode('stickyNoteAgentflow')).toBe(true)
        })

        it('should return false for regular node names', () => {
            const filter = new FlowDataFilter()

            expect(filter.shouldFilterNode('startAgentflow')).toBe(false)
            expect(filter.shouldFilterNode('llmAgentflow')).toBe(false)
            expect(filter.shouldFilterNode('finishDialogAgentflow')).toBe(false)
        })

        it('should return true for custom additional node names', () => {
            const filter = new FlowDataFilter({
                additionalNodeNames: ['customUINode']
            })

            expect(filter.shouldFilterNode('customUINode')).toBe(true)
        })
    })

    describe('filterUIOnlyNodes', () => {
        it('should not modify flow data without UI-only nodes', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any,
                    { id: 'e2', source: 'llm_1', target: 'finish_1' } as any
                ]
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(0)
            expect(result.filteredEdgesCount).toBe(0)
            expect(result.filteredNodeIds).toEqual([])
            expect(result.flowData.nodes.length).toBe(3)
            expect(result.flowData.edges.length).toBe(2)
        })

        it('should filter out StickyNote nodes', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'sticky_1', data: { name: 'stickyNoteAgentflow', label: 'Note' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any,
                    { id: 'e2', source: 'llm_1', target: 'finish_1' } as any
                ]
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(1)
            expect(result.filteredEdgesCount).toBe(0)
            expect(result.filteredNodeIds).toEqual(['sticky_1'])
            expect(result.flowData.nodes.length).toBe(3)
            expect(result.flowData.edges.length).toBe(2)
            expect(result.flowData.nodes.find((n) => n.id === 'sticky_1')).toBeUndefined()
        })

        it('should filter out edges connected to StickyNote nodes', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'sticky_1', data: { name: 'stickyNoteAgentflow', label: 'Note' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'sticky_1' } as any,
                    { id: 'e2', source: 'sticky_1', target: 'llm_1' } as any,
                    { id: 'e3', source: 'llm_1', target: 'finish_1' } as any
                ]
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(1)
            expect(result.filteredEdgesCount).toBe(2)
            expect(result.filteredNodeIds).toEqual(['sticky_1'])
            expect(result.flowData.nodes.length).toBe(3)
            expect(result.flowData.edges.length).toBe(1)
            expect(result.flowData.edges[0].id).toBe('e3')
        })

        it('should filter multiple StickyNote nodes', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'sticky_1', data: { name: 'stickyNoteAgentflow', label: 'Note 1' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'sticky_2', data: { name: 'stickyNoteAgentflow', label: 'Note 2' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any,
                    { id: 'e2', source: 'llm_1', target: 'finish_1' } as any
                ]
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(2)
            expect(result.filteredEdgesCount).toBe(0)
            expect(result.filteredNodeIds).toContain('sticky_1')
            expect(result.filteredNodeIds).toContain('sticky_2')
            expect(result.filteredNodeIds.length).toBe(2)
            expect(result.flowData.nodes.length).toBe(3)
        })

        it('should filter custom additional node types', () => {
            const filter = new FlowDataFilter({
                additionalNodeNames: ['customUINode'],
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'custom_1', data: { name: 'customUINode', label: 'Custom' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'finish_1' } as any
                ]
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(1)
            expect(result.filteredNodeIds).toEqual(['custom_1'])
            expect(result.flowData.nodes.length).toBe(2)
        })

        it('should handle empty flow data', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const flowData: IReactFlowObject = {
                nodes: [],
                edges: []
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(0)
            expect(result.filteredEdgesCount).toBe(0)
            expect(result.filteredNodeIds).toEqual([])
            expect(result.flowData.nodes.length).toBe(0)
            expect(result.flowData.edges.length).toBe(0)
        })

        it('should not mutate original flow data', () => {
            const filter = new FlowDataFilter({ enableLogging: false })
            const originalFlowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'sticky_1', data: { name: 'stickyNoteAgentflow', label: 'Note' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'finish_1' } as any
                ]
            }

            const originalNodeCount = originalFlowData.nodes.length
            const originalEdgeCount = originalFlowData.edges.length

            filter.filterUIOnlyNodes(originalFlowData)

            // Original should not be mutated
            expect(originalFlowData.nodes.length).toBe(originalNodeCount)
            expect(originalFlowData.edges.length).toBe(originalEdgeCount)
            expect(originalFlowData.nodes.find((n) => n.id === 'sticky_1')).toBeDefined()
        })
    })

    describe('getFilteredNodeNames', () => {
        it('should return all node names to filter', () => {
            const filter = new FlowDataFilter()
            const names = filter.getFilteredNodeNames()

            expect(names).toContain('stickyNoteAgentflow')
            expect(Array.isArray(names)).toBe(true)
        })

        it('should return additional node names', () => {
            const filter = new FlowDataFilter({
                additionalNodeNames: ['custom1', 'custom2']
            })
            const names = filter.getFilteredNodeNames()

            expect(names).toContain('stickyNoteAgentflow')
            expect(names).toContain('custom1')
            expect(names).toContain('custom2')
        })
    })

    describe('filterUnreachableNodes', () => {
        it('should filter unreachable nodes automatically', () => {
            const filter = new FlowDataFilter({
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any, // unreachable
                    { id: 'directReply_1', data: { name: 'directReplyAgentflow', label: 'Direct Reply' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any,
                    { id: 'e2', source: 'llm_1', target: 'directReply_1' } as any
                    // finish_1 has no incoming edges - unreachable
                ],
                viewport: { x: 0, y: 0, zoom: 1 }
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(1)
            expect(result.unreachableNodeIds).toContain('finish_1')
            expect(result.uiOnlyNodeIds).toEqual([])
            expect(result.flowData.nodes.length).toBe(3)
            expect(result.flowData.nodes.find((n) => n.id === 'finish_1')).toBeUndefined()
        })

        it('should not filter start node even without incoming edges', () => {
            const filter = new FlowDataFilter({
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'finish_1' } as any
                ],
                viewport: { x: 0, y: 0, zoom: 1 }
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(0)
            expect(result.unreachableNodeIds).toEqual([])
            expect(result.flowData.nodes.length).toBe(2)
        })

        it('should filter both UI-only and unreachable nodes', () => {
            const filter = new FlowDataFilter({
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'sticky_1', data: { name: 'stickyNoteAgentflow', label: 'Note' } } as any, // UI-only
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any // unreachable
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any
                    // finish_1 has no incoming edges
                ],
                viewport: { x: 0, y: 0, zoom: 1 }
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(2)
            expect(result.uiOnlyNodeIds).toContain('sticky_1')
            expect(result.unreachableNodeIds).toContain('finish_1')
            expect(result.flowData.nodes.length).toBe(2)
            expect(result.flowData.nodes.find((n) => n.id === 'sticky_1')).toBeUndefined()
            expect(result.flowData.nodes.find((n) => n.id === 'finish_1')).toBeUndefined()
        })

        it('should filter unreachable nodes (nodes without incoming edges that are not start nodes)', () => {
            const filter = new FlowDataFilter({
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish' } } as any // unreachable - no incoming edge
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any
                ],
                viewport: { x: 0, y: 0, zoom: 1 }
            }

            const result = filter.filterUIOnlyNodes(flowData)

            // finish_1 has no incoming edges and is not a start node
            // It must be filtered to prevent UnreachableNodeError
            expect(result.filteredNodesCount).toBe(1)
            expect(result.unreachableNodeIds).toContain('finish_1')
            expect(result.flowData.nodes.length).toBe(2)
        })

        it('should filter multiple unreachable nodes', () => {
            const filter = new FlowDataFilter({
                enableLogging: false
            })
            const flowData: IReactFlowObject = {
                nodes: [
                    { id: 'start_1', data: { name: 'startAgentflow', label: 'Start' } } as any,
                    { id: 'llm_1', data: { name: 'llmAgentflow', label: 'LLM' } } as any,
                    { id: 'finish_1', data: { name: 'finishDialogAgentflow', label: 'Finish 1' } } as any, // unreachable
                    { id: 'finish_2', data: { name: 'finishDialogAgentflow', label: 'Finish 2' } } as any, // unreachable
                    { id: 'directReply_1', data: { name: 'directReplyAgentflow', label: 'Direct' } } as any // unreachable
                ],
                edges: [
                    { id: 'e1', source: 'start_1', target: 'llm_1' } as any
                ],
                viewport: { x: 0, y: 0, zoom: 1 }
            }

            const result = filter.filterUIOnlyNodes(flowData)

            expect(result.filteredNodesCount).toBe(3)
            expect(result.unreachableNodeIds).toContain('finish_1')
            expect(result.unreachableNodeIds).toContain('finish_2')
            expect(result.unreachableNodeIds).toContain('directReply_1')
            expect(result.unreachableNodeIds.length).toBe(3)
            expect(result.flowData.nodes.length).toBe(2)
        })
    })
})
}
