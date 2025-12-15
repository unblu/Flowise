import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    buildNodeMetadataMap,
    extractNodeTypeFromId,
    NodeStatusStreamer
} from '../../../src/utils/langgraph/streaming/nodeStatusStreamer'
import { IServerSideEventStreamer } from 'flowise-components'

// Mock the logger
vi.mock('../../../src/utils/logger', () => ({
    default: {
        debug: vi.fn(),
        info: vi.fn(),
        warn: vi.fn(),
        error: vi.fn()
    }
}))

export function nodeStatusStreamerTest() {
    describe('nodeStatusStreamer', () => {
        describe('extractNodeTypeFromId', () => {
            it('should extract node type from standard node ID format', () => {
                expect(extractNodeTypeFromId('humanInputAgentflow_0')).toBe('humanInputAgentflow')
            })

            it('should extract node type from node ID with higher index', () => {
                expect(extractNodeTypeFromId('conditionAgentflow_5')).toBe('conditionAgentflow')
            })

            it('should extract node type from node ID with double-digit index', () => {
                expect(extractNodeTypeFromId('llmAgentflow_12')).toBe('llmAgentflow')
            })

            it('should return original ID if no underscore-number suffix', () => {
                expect(extractNodeTypeFromId('someNodeWithoutSuffix')).toBe('someNodeWithoutSuffix')
            })

            it('should handle node IDs with multiple underscores', () => {
                // e.g. custom_function_node_0 -> custom_function_node
                expect(extractNodeTypeFromId('custom_function_node_0')).toBe('custom_function_node')
            })

            it('should not strip underscore if not followed by a number', () => {
                expect(extractNodeTypeFromId('node_name_test')).toBe('node_name_test')
            })
        })

        describe('buildNodeMetadataMap', () => {
            it('should build metadata map with correct node names', () => {
                const nodes = [
                    {
                        id: 'humanInputAgentflow_0',
                        data: {
                            name: 'humanInputAgentflow',
                            label: 'Human Input'
                        }
                    },
                    {
                        id: 'conditionAgentflow_0',
                        data: {
                            name: 'conditionAgentflow',
                            label: 'Condition'
                        }
                    }
                ]
                const edges: any[] = []

                const metadataMap = buildNodeMetadataMap(nodes, edges)

                expect(metadataMap['humanInputAgentflow_0'].name).toBe('humanInputAgentflow')
                expect(metadataMap['humanInputAgentflow_0'].label).toBe('Human Input')
                expect(metadataMap['conditionAgentflow_0'].name).toBe('conditionAgentflow')
                expect(metadataMap['conditionAgentflow_0'].label).toBe('Condition')
            })

            it('should use node ID as fallback when data.name is missing', () => {
                const nodes = [
                    {
                        id: 'unknownNode_0',
                        data: {
                            label: 'Unknown Node'
                            // name is missing
                        }
                    }
                ]
                const edges: any[] = []

                const metadataMap = buildNodeMetadataMap(nodes, edges)

                // Current behavior: falls back to node ID
                // After fix: should extract node type from ID
                expect(metadataMap['unknownNode_0'].name).toBe('unknownNode')
            })

            it('should build correct previousNodeIds from edges', () => {
                const nodes = [
                    { id: 'start_0', data: { name: 'start', label: 'Start' } },
                    { id: 'middle_0', data: { name: 'middle', label: 'Middle' } },
                    { id: 'end_0', data: { name: 'end', label: 'End' } }
                ]
                const edges = [
                    { source: 'start_0', target: 'middle_0' },
                    { source: 'middle_0', target: 'end_0' }
                ]

                const metadataMap = buildNodeMetadataMap(nodes, edges as any)

                expect(metadataMap['start_0'].previousNodeIds).toEqual([])
                expect(metadataMap['middle_0'].previousNodeIds).toEqual(['start_0'])
                expect(metadataMap['end_0'].previousNodeIds).toEqual(['middle_0'])
            })
        })

        describe('NodeStatusStreamer', () => {
            let mockStreamer: IServerSideEventStreamer
            let nodeStatusStreamer: NodeStatusStreamer

            beforeEach(() => {
                mockStreamer = {
                    streamAgentFlowExecutedDataEvent: vi.fn(),
                    streamCustomEvent: vi.fn(),
                    streamStartEvent: vi.fn(),
                    streamEndEvent: vi.fn(),
                    streamTokenEvent: vi.fn(),
                    streamSourceDocumentsEvent: vi.fn(),
                    streamArtifactsEvent: vi.fn(),
                    streamToolEvent: vi.fn(),
                    streamUsedToolsEvent: vi.fn(),
                    streamFileAnnotationsEvent: vi.fn(),
                    streamActionEvent: vi.fn(),
                    streamAbortEvent: vi.fn(),
                    streamAgentReasoningEvent: vi.fn(),
                    streamNextAgentEvent: vi.fn(),
                    streamNextAgentFlowEvent: vi.fn(),
                    streamError: vi.fn(),
                    streamMetadataEvent: vi.fn()
                } as unknown as IServerSideEventStreamer
            })

            it('should use node type from metadata when available', () => {
                const nodeMetadataMap = {
                    humanInputAgentflow_0: {
                        name: 'humanInputAgentflow',
                        label: 'Human Input',
                        previousNodeIds: []
                    }
                }

                nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                const nodeResult = {
                    output: { content: 'test' },
                    state: {}
                }

                nodeStatusStreamer.streamNodeStatus('humanInputAgentflow_0', 'FINISHED', nodeResult)

                const executedData = nodeStatusStreamer.getExecutedData()
                expect(executedData[0].data.name).toBe('humanInputAgentflow')
                expect(executedData[0].nodeLabel).toBe('Human Input')
            })

            it('should extract node type from ID when node not in metadata map (subgraph nodes)', () => {
                // Empty metadata map - simulates subgraph node not being in parent flow's metadata
                const nodeMetadataMap = {}

                nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                const nodeResult = {
                    output: { content: 'test' },
                    state: {}
                }

                nodeStatusStreamer.streamNodeStatus('humanInputAgentflow_0', 'FINISHED', nodeResult)

                const executedData = nodeStatusStreamer.getExecutedData()

                // After fix: should extract 'humanInputAgentflow' from 'humanInputAgentflow_0'
                // NOT fall back to the full nodeId
                expect(executedData[0].data.name).toBe('humanInputAgentflow')
                expect(executedData[0].nodeLabel).not.toBe('humanInputAgentflow_0')
            })

            it('should handle subgraph condition agent node correctly', () => {
                const nodeMetadataMap = {}

                nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                const nodeResult = {
                    output: {
                        conditions: [{ output: 'Any other topic', isFulfilled: true }],
                        content: '{"output": "Any other topic"}'
                    },
                    state: {}
                }

                nodeStatusStreamer.streamNodeStatus('conditionAgentAgentflow_0', 'FINISHED', nodeResult)

                const executedData = nodeStatusStreamer.getExecutedData()
                expect(executedData[0].data.name).toBe('conditionAgentAgentflow')
            })

            it('should preserve nodeId in data.id field', () => {
                const nodeMetadataMap = {}

                nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                nodeStatusStreamer.streamNodeStatus('humanInputAgentflow_0', 'FINISHED', { output: {}, state: {} })

                const executedData = nodeStatusStreamer.getExecutedData()
                // id should still be the full nodeId for identification
                expect(executedData[0].data.id).toBe('humanInputAgentflow_0')
                // name should be the node type
                expect(executedData[0].data.name).toBe('humanInputAgentflow')
            })
        })
    })
}

// Run tests
nodeStatusStreamerTest()
