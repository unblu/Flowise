import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
    buildNodeMetadataMap,
    extractNodeTypeFromId,
    NodeStatusStreamer
} from '../../../src/utils/langgraph/streaming/nodeStatusStreamer'
import { IServerSideEventStreamer } from 'flowise-components'
import { NodeMetadataMap, SubgraphMetadata } from '../../../src/utils/langgraph/execution/types'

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
                    streamMetadataEvent: vi.fn(),
                    streamAgentFlowEvent: vi.fn()
                } as unknown as IServerSideEventStreamer
            })

            // -----------------------------------------------------------------
            // Bug 2 Fix: executedData collection without SSE
            // -----------------------------------------------------------------
            describe('executedData collection without SSE (Bug 2 fix)', () => {
                it('should collect executedData even when sseStreamer is undefined', () => {
                    const nodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        unbluTextMessageAgentflow_0: {
                            name: 'unbluTextMessageAgentflow',
                            label: 'Unblu Text Message',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    // Create streamer WITHOUT sseStreamer (undefined)
                    nodeStatusStreamer = new NodeStatusStreamer(undefined, 'test-chat-id', nodeMetadataMap)

                    // Stream node status
                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('unbluTextMessageAgentflow_0', 'FINISHED', {
                        output: {
                            content: 'Hello from Unblu',
                            nodeResult: {
                                $_type: 'TextPostMessageData',
                                type: 'TEXT',
                                text: 'Hello from Unblu',
                                textType: 'SIMPLE_TEXT'
                            }
                        },
                        state: {}
                    })

                    // executedData should still be collected
                    const executedData = nodeStatusStreamer.getExecutedData()
                    expect(executedData.length).toBe(2)
                    expect(executedData[0].nodeId).toBe('startAgentflow_0')
                    expect(executedData[1].nodeId).toBe('unbluTextMessageAgentflow_0')
                    expect(executedData[1].data.output.content).toBe('Hello from Unblu')
                })

                it('should not throw when calling SSE methods without sseStreamer', () => {
                    const nodeMetadataMap = {
                        testNode_0: {
                            name: 'testNode',
                            label: 'Test',
                            previousNodeIds: []
                        }
                    }

                    // Create streamer WITHOUT sseStreamer
                    nodeStatusStreamer = new NodeStatusStreamer(undefined, 'test-chat-id', nodeMetadataMap)

                    // These should NOT throw even without sseStreamer
                    expect(() => nodeStatusStreamer.streamStart()).not.toThrow()
                    expect(() => nodeStatusStreamer.streamToken('test token')).not.toThrow()
                    expect(() => nodeStatusStreamer.streamCustomEvent('test', { data: 'test' })).not.toThrow()
                    expect(() => nodeStatusStreamer.streamFlowEvent('FINISHED')).not.toThrow()
                    expect(() => nodeStatusStreamer.streamAction({ type: 'test' })).not.toThrow()
                    expect(() => nodeStatusStreamer.streamEnd()).not.toThrow()
                })

                it('should collect executedData for Unblu nodes in sync API call scenario', () => {
                    // This simulates Bug 2: Unblu text message executed data missing
                    // when calling the API without SSE streaming
                    const nodeMetadataMap = {
                        unbluBotStartAgentflow_0: {
                            name: 'unbluBotStartAgentflow',
                            label: 'Unblu Bot Start',
                            previousNodeIds: []
                        },
                        unbluTextMessageAgentflow_0: {
                            name: 'unbluTextMessageAgentflow',
                            label: 'Unblu Text Message',
                            previousNodeIds: ['unbluBotStartAgentflow_0']
                        },
                        finishAgentflow_0: {
                            name: 'finishAgentflow',
                            label: 'Finish',
                            previousNodeIds: ['unbluTextMessageAgentflow_0']
                        }
                    }

                    // No sseStreamer - simulates sync API call
                    nodeStatusStreamer = new NodeStatusStreamer(undefined, 'test-chat-id', nodeMetadataMap)

                    // Stream all nodes
                    nodeStatusStreamer.streamNodeStatus('unbluBotStartAgentflow_0', 'FINISHED', {
                        output: { question: 'Hello' },
                        state: {}
                    })
                    nodeStatusStreamer.streamNodeStatus('unbluTextMessageAgentflow_0', 'FINISHED', {
                        output: {
                            content: 'Welcome to support!',
                            nodeResult: {
                                $_type: 'TextPostMessageData',
                                type: 'TEXT',
                                text: 'Welcome to support!',
                                textType: 'SIMPLE_TEXT'
                            }
                        },
                        state: {}
                    })
                    nodeStatusStreamer.streamNodeStatus('finishAgentflow_0', 'FINISHED', {
                        output: { content: 'Done' },
                        state: {}
                    })

                    // All executedData should be collected
                    const executedData = nodeStatusStreamer.getExecutedData()
                    expect(executedData.length).toBe(3)

                    // Verify Unblu text message data is present (Bug 2 fix verification)
                    const unbluTextMessage = executedData.find(d => d.nodeId === 'unbluTextMessageAgentflow_0')
                    expect(unbluTextMessage).toBeDefined()
                    expect(unbluTextMessage?.data.output.content).toBe('Welcome to support!')
                    expect(unbluTextMessage?.data.output.nodeResult.$_type).toBe('TextPostMessageData')
                })

                it('should work with both SSE and non-SSE scenarios using same API', () => {
                    const nodeMetadataMap = {
                        testNode_0: {
                            name: 'testNode',
                            label: 'Test',
                            previousNodeIds: []
                        }
                    }

                    // With SSE
                    const streamerWithSSE = new NodeStatusStreamer(mockStreamer, 'chat-1', nodeMetadataMap)
                    streamerWithSSE.streamNodeStatus('testNode_0', 'FINISHED', { output: { data: 'with-sse' }, state: {} })

                    // Without SSE
                    const streamerWithoutSSE = new NodeStatusStreamer(undefined, 'chat-2', nodeMetadataMap)
                    streamerWithoutSSE.streamNodeStatus('testNode_0', 'FINISHED', { output: { data: 'without-sse' }, state: {} })

                    // Both should have executedData
                    expect(streamerWithSSE.getExecutedData().length).toBe(1)
                    expect(streamerWithoutSSE.getExecutedData().length).toBe(1)

                    // SSE streamer should have been called
                    expect(mockStreamer.streamNextAgentFlowEvent).toHaveBeenCalled()
                    expect(mockStreamer.streamAgentFlowExecutedDataEvent).toHaveBeenCalled()
                })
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

        // =========================================================================
        // Subgraph Node Streaming Tests
        // =========================================================================
        describe('Subgraph Node Streaming', () => {
            let mockStreamer: IServerSideEventStreamer
            let nodeStatusStreamer: NodeStatusStreamer

            // Helper to create mock SSE streamer
            const createMockStreamer = (): IServerSideEventStreamer => ({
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
                streamMetadataEvent: vi.fn(),
                streamAgentFlowEvent: vi.fn()
            }) as unknown as IServerSideEventStreamer

            beforeEach(() => {
                mockStreamer = createMockStreamer()
            })

            // -----------------------------------------------------------------
            // ExecuteFlow Filtering
            // -----------------------------------------------------------------
            describe('ExecuteFlow Filtering', () => {
                it('should filter out ExecuteFlow nodes from executedData', () => {
                    // Parent flow metadata with ExecuteFlow node
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        },
                        endAgentflow_0: {
                            name: 'endAgentflow',
                            label: 'End',
                            previousNodeIds: ['executeFlowAgentflow_0']
                        }
                    }

                    // Subgraph metadata
                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            subgraph_startAgentflow_0: {
                                name: 'startAgentflow',
                                label: 'Start',
                                previousNodeIds: []
                            },
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: ['subgraph_startAgentflow_0']
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream ExecuteFlow node - should be filtered
                    nodeStatusStreamer.streamNodeStatus('executeFlowAgentflow_0', 'FINISHED', {
                        output: { content: 'subgraph result' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // ExecuteFlow should NOT appear in executedData
                    expect(executedData.find(d => d.nodeId === 'executeFlowAgentflow_0')).toBeUndefined()
                    expect(executedData.length).toBe(0)
                })

                it('should NOT filter regular parent nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        llmAgentflow_0: {
                            name: 'llmAgentflow',
                            label: 'LLM',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: { content: 'hello' }, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData.length).toBe(2)
                    expect(executedData[0].nodeId).toBe('startAgentflow_0')
                    expect(executedData[1].nodeId).toBe('llmAgentflow_0')
                })
            })

            // -----------------------------------------------------------------
            // Subgraph Node Metadata
            // -----------------------------------------------------------------
            describe('Subgraph Node Metadata', () => {
                it('should mark subgraph nodes with isSubgraphNode=true', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            humanInputAgentflow_0: {
                                name: 'humanInputAgentflow',
                                label: 'Human Input',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream a subgraph node
                    nodeStatusStreamer.streamNodeStatus('humanInputAgentflow_0', 'FINISHED', {
                        output: { content: 'test' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].isSubgraphNode).toBe(true)
                })

                it('should set parentExecuteFlowNodeId for subgraph nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', {
                        output: { content: 'hello' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
                })

                it('should set subgraphFlowId for subgraph nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: []
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-abc-123',
                        subgraphFlowName: 'Customer Support Flow',
                        nodeMetadataMap: {
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'LLM',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', {
                        output: { content: 'response' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].subgraphFlowId).toBe('subflow-abc-123')
                })

                it('should NOT mark parent nodes as subgraph nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        }
                    }

                    nodeStatusStreamer = new NodeStatusStreamer(mockStreamer, 'test-chat-id', nodeMetadataMap)

                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].isSubgraphNode).toBeUndefined()
                    expect(executedData[0].parentExecuteFlowNodeId).toBeUndefined()
                    expect(executedData[0].subgraphFlowId).toBeUndefined()
                })
            })

            // -----------------------------------------------------------------
            // previousNodeIds Correction
            // -----------------------------------------------------------------
            describe('previousNodeIds Correction', () => {
                it('should connect first subgraph node to ExecuteFlow predecessors', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            // This is the FIRST node in the subgraph (no predecessors in subgraph)
                            subgraph_startAgentflow_0: {
                                name: 'startAgentflow',
                                label: 'Start',
                                previousNodeIds: []  // Empty in subgraph context
                            },
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: ['subgraph_startAgentflow_0']
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream the first subgraph node
                    nodeStatusStreamer.streamNodeStatus('subgraph_startAgentflow_0', 'FINISHED', {
                        output: {},
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // First subgraph node should connect to ExecuteFlow's predecessors
                    // ExecuteFlow's previousNodeIds was ['startAgentflow_0']
                    expect(executedData[0].previousNodeIds).toEqual(['startAgentflow_0'])
                })

                it('should preserve internal subgraph edges for middle nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            subgraph_startAgentflow_0: {
                                name: 'startAgentflow',
                                label: 'Start',
                                previousNodeIds: []
                            },
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'LLM',
                                previousNodeIds: ['subgraph_startAgentflow_0']
                            },
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: ['llmAgentflow_0']
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream nodes in order
                    nodeStatusStreamer.streamNodeStatus('subgraph_startAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Middle nodes should preserve their internal subgraph edges
                    expect(executedData[1].previousNodeIds).toEqual(['subgraph_startAgentflow_0'])
                    expect(executedData[2].previousNodeIds).toEqual(['llmAgentflow_0'])
                })

                it('should track last subgraph node for parent nodes after ExecuteFlow', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        },
                        endAgentflow_0: {
                            name: 'endAgentflow',
                            label: 'End',
                            previousNodeIds: ['executeFlowAgentflow_0']  // Original edge to ExecuteFlow
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream subgraph node first
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    // Then stream the parent node after ExecuteFlow
                    nodeStatusStreamer.streamNodeStatus('endAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // The end node should now point to the last subgraph node instead of ExecuteFlow
                    expect(executedData[1].previousNodeIds).toEqual(['directReplyAgentflow_0'])
                })
            })

            // -----------------------------------------------------------------
            // Edge Cases
            // -----------------------------------------------------------------
            describe('Edge Cases', () => {
                it('should handle nested subgraphs (ExecuteFlow within ExecuteFlow)', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow (Outer)',
                            previousNodeIds: []
                        }
                    }

                    // Outer subgraph contains another ExecuteFlow
                    const subgraphMetadata: SubgraphMetadata[] = [
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_0',
                            subgraphFlowId: 'outer-subflow',
                            subgraphFlowName: 'Outer Subflow',
                            nodeMetadataMap: {
                                executeFlowAgentflow_1: {
                                    name: 'executeFlowAgentflow',
                                    label: 'Execute Flow (Inner)',
                                    previousNodeIds: []
                                }
                            }
                        },
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_1',
                            subgraphFlowId: 'inner-subflow',
                            subgraphFlowName: 'Inner Subflow',
                            nodeMetadataMap: {
                                directReplyAgentflow_0: {
                                    name: 'directReplyAgentflow',
                                    label: 'Direct Reply',
                                    previousNodeIds: []
                                }
                            }
                        }
                    ]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream the innermost node
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', {
                        output: { content: 'nested result' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].isSubgraphNode).toBe(true)
                    expect(executedData[0].subgraphFlowId).toBe('inner-subflow')
                    // Should track the depth or parent chain
                    expect(executedData[0].subgraphDepth).toBe(2)
                })

                it('should handle interrupted subgraph (HumanInput)', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            humanInputAgentflow_0: {
                                name: 'humanInputAgentflow',
                                label: 'Human Input',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream parent start node
                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    // Stream HumanInput from subgraph (will cause interrupt)
                    nodeStatusStreamer.streamNodeStatus('humanInputAgentflow_0', 'FINISHED', {
                        output: { content: 'waiting for input' },
                        state: {}
                    })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Should have 2 nodes: start and humanInput (ExecuteFlow filtered)
                    expect(executedData.length).toBe(2)
                    expect(executedData[0].nodeId).toBe('startAgentflow_0')
                    expect(executedData[1].nodeId).toBe('humanInputAgentflow_0')
                    expect(executedData[1].isSubgraphNode).toBe(true)

                    // HumanInput should connect to start (via ExecuteFlow's predecessors)
                    expect(executedData[1].previousNodeIds).toEqual(['startAgentflow_0'])
                })

                it('should handle multiple ExecuteFlow nodes in same flow', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow 1',
                            previousNodeIds: ['startAgentflow_0']
                        },
                        executeFlowAgentflow_1: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow 2',
                            previousNodeIds: ['executeFlowAgentflow_0']
                        },
                        endAgentflow_0: {
                            name: 'endAgentflow',
                            label: 'End',
                            previousNodeIds: ['executeFlowAgentflow_1']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_0',
                            subgraphFlowId: 'subflow-1',
                            subgraphFlowName: 'Subflow 1',
                            nodeMetadataMap: {
                                directReplyAgentflow_0: {
                                    name: 'directReplyAgentflow',
                                    label: 'Direct Reply 1',
                                    previousNodeIds: []
                                }
                            }
                        },
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_1',
                            subgraphFlowId: 'subflow-2',
                            subgraphFlowName: 'Subflow 2',
                            nodeMetadataMap: {
                                llmAgentflow_0: {
                                    name: 'llmAgentflow',
                                    label: 'LLM',
                                    previousNodeIds: []
                                }
                            }
                        }
                    ]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream in order
                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: {}, state: {} })
                    nodeStatusStreamer.streamNodeStatus('endAgentflow_0', 'FINISHED', { output: {}, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Should have 4 nodes: start, directReply (from subflow 1), llm (from subflow 2), end
                    expect(executedData.length).toBe(4)

                    // Check flow connections
                    expect(executedData[0].nodeId).toBe('startAgentflow_0')
                    expect(executedData[0].previousNodeIds).toEqual([])

                    expect(executedData[1].nodeId).toBe('directReplyAgentflow_0')
                    expect(executedData[1].subgraphFlowId).toBe('subflow-1')
                    expect(executedData[1].previousNodeIds).toEqual(['startAgentflow_0'])

                    expect(executedData[2].nodeId).toBe('llmAgentflow_0')
                    expect(executedData[2].subgraphFlowId).toBe('subflow-2')
                    // Second subgraph should connect to last node of first subgraph
                    expect(executedData[2].previousNodeIds).toEqual(['directReplyAgentflow_0'])

                    expect(executedData[3].nodeId).toBe('endAgentflow_0')
                    // End should connect to last subgraph node
                    expect(executedData[3].previousNodeIds).toEqual(['llmAgentflow_0'])
                })

                it('should use correct metadata for subgraph nodes with same nodeId as parent nodes', () => {
                    // Edge case: subgraph has a node with same ID pattern as parent
                    const nodeMetadataMap: NodeMetadataMap = {
                        llmAgentflow_0: {
                            name: 'llmAgentflow',
                            label: 'Parent LLM',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['llmAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            // Same nodeId pattern as parent!
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'Subgraph LLM',  // Different label
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream parent LLM first
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: { content: 'parent' }, state: {} })

                    // Now stream subgraph LLM (same nodeId!)
                    // This requires context awareness - we need to know we're in a subgraph
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: { content: 'subgraph' }, state: {} })

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Both should be recorded
                    expect(executedData.length).toBe(2)

                    // First is parent
                    expect(executedData[0].nodeLabel).toBe('Parent LLM')
                    expect(executedData[0].isSubgraphNode).toBeUndefined()

                    // Second is subgraph
                    expect(executedData[1].nodeLabel).toBe('Subgraph LLM')
                    expect(executedData[1].isSubgraphNode).toBe(true)
                })
            })
        })

        // =========================================================================
        // Namespace-Based Subgraph Identification (LangGraph subgraphs: true)
        // =========================================================================
        describe('Namespace-Based Subgraph Identification', () => {
            let mockStreamer: IServerSideEventStreamer
            let nodeStatusStreamer: NodeStatusStreamer

            // Helper to create mock SSE streamer
            const createMockStreamer = (): IServerSideEventStreamer => ({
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
                streamMetadataEvent: vi.fn(),
                streamAgentFlowEvent: vi.fn()
            }) as unknown as IServerSideEventStreamer

            beforeEach(() => {
                mockStreamer = createMockStreamer()
            })

            describe('Basic Namespace Handling', () => {
                it('should identify subgraph nodes via namespace parameter', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'LLM',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream with namespace (simulating LangGraph subgraphs: true)
                    nodeStatusStreamer.streamNodeStatus(
                        'llmAgentflow_0',
                        'FINISHED',
                        { output: { content: 'test' }, state: {} },
                        undefined,
                        ['executeFlowAgentflow_0']  // namespace from LangGraph
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData.length).toBe(1)
                    expect(executedData[0].isSubgraphNode).toBe(true)
                    expect(executedData[0].parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
                    expect(executedData[0].subgraphFlowId).toBe('subflow-123')
                    expect(executedData[0].subgraphDepth).toBe(1)
                })

                it('should NOT mark parent nodes as subgraph when namespace is empty', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        }
                    }

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap
                    )

                    // Stream without namespace or with empty namespace (parent graph node)
                    nodeStatusStreamer.streamNodeStatus(
                        'startAgentflow_0',
                        'FINISHED',
                        { output: {}, state: {} },
                        undefined,
                        []  // empty namespace = parent graph
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData.length).toBe(1)
                    expect(executedData[0].isSubgraphNode).toBeUndefined()
                    expect(executedData[0].parentExecuteFlowNodeId).toBeUndefined()
                })

                it('should NOT mark parent nodes as subgraph when namespace is undefined', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        llmAgentflow_0: {
                            name: 'llmAgentflow',
                            label: 'LLM',
                            previousNodeIds: []
                        }
                    }

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap
                    )

                    // Stream without namespace parameter
                    nodeStatusStreamer.streamNodeStatus(
                        'llmAgentflow_0',
                        'FINISHED',
                        { output: {}, state: {} }
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].isSubgraphNode).toBeUndefined()
                })
            })

            describe('Nested Subgraphs with Namespace', () => {
                it('should correctly identify depth for nested subgraphs', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow (Outer)',
                            previousNodeIds: []
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_0',
                            subgraphFlowId: 'outer-subflow',
                            subgraphFlowName: 'Outer Subflow',
                            nodeMetadataMap: {
                                executeFlowAgentflow_1: {
                                    name: 'executeFlowAgentflow',
                                    label: 'Execute Flow (Inner)',
                                    previousNodeIds: []
                                }
                            }
                        },
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_1',
                            subgraphFlowId: 'inner-subflow',
                            subgraphFlowName: 'Inner Subflow',
                            nodeMetadataMap: {
                                directReplyAgentflow_0: {
                                    name: 'directReplyAgentflow',
                                    label: 'Direct Reply',
                                    previousNodeIds: []
                                }
                            }
                        }
                    ]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream nested subgraph node with full namespace path
                    nodeStatusStreamer.streamNodeStatus(
                        'directReplyAgentflow_0',
                        'FINISHED',
                        { output: { content: 'nested' }, state: {} },
                        undefined,
                        ['executeFlowAgentflow_0', 'executeFlowAgentflow_1']  // nested namespace
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].isSubgraphNode).toBe(true)
                    expect(executedData[0].parentExecuteFlowNodeId).toBe('executeFlowAgentflow_1')
                    expect(executedData[0].subgraphFlowId).toBe('inner-subflow')
                    expect(executedData[0].subgraphDepth).toBe(2)  // depth = namespace length
                })

                it('should handle first-level subgraph correctly', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-abc',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            humanInputAgentflow_0: {
                                name: 'humanInputAgentflow',
                                label: 'Human Input',
                                previousNodeIds: []
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Single-level namespace
                    nodeStatusStreamer.streamNodeStatus(
                        'humanInputAgentflow_0',
                        'FINISHED',
                        { output: {}, state: {} },
                        undefined,
                        ['executeFlowAgentflow_0']
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData[0].subgraphDepth).toBe(1)
                    expect(executedData[0].parentExecuteFlowNodeId).toBe('executeFlowAgentflow_0')
                })
            })

            describe('Mixed Parent and Subgraph Streaming', () => {
                it('should correctly handle interleaved parent and subgraph nodes', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: ['startAgentflow_0']
                        },
                        endAgentflow_0: {
                            name: 'endAgentflow',
                            label: 'End',
                            previousNodeIds: ['executeFlowAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-123',
                        subgraphFlowName: 'My Subflow',
                        nodeMetadataMap: {
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'LLM',
                                previousNodeIds: []
                            },
                            directReplyAgentflow_0: {
                                name: 'directReplyAgentflow',
                                label: 'Direct Reply',
                                previousNodeIds: ['llmAgentflow_0']
                            }
                        }
                    }]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream parent node (empty namespace)
                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, [])

                    // Stream subgraph nodes (with namespace)
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, ['executeFlowAgentflow_0'])
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, ['executeFlowAgentflow_0'])

                    // Stream parent node after subgraph (empty namespace)
                    nodeStatusStreamer.streamNodeStatus('endAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, [])

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData.length).toBe(4)

                    // Parent node
                    expect(executedData[0].nodeId).toBe('startAgentflow_0')
                    expect(executedData[0].isSubgraphNode).toBeUndefined()

                    // Subgraph nodes
                    expect(executedData[1].nodeId).toBe('llmAgentflow_0')
                    expect(executedData[1].isSubgraphNode).toBe(true)

                    expect(executedData[2].nodeId).toBe('directReplyAgentflow_0')
                    expect(executedData[2].isSubgraphNode).toBe(true)

                    // Parent node after subgraph
                    expect(executedData[3].nodeId).toBe('endAgentflow_0')
                    expect(executedData[3].isSubgraphNode).toBeUndefined()
                    // Should connect to last subgraph node
                    expect(executedData[3].previousNodeIds).toEqual(['directReplyAgentflow_0'])
                })

                it('should handle multiple ExecuteFlow nodes with namespaces', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        },
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow 1',
                            previousNodeIds: ['startAgentflow_0']
                        },
                        executeFlowAgentflow_1: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow 2',
                            previousNodeIds: ['executeFlowAgentflow_0']
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_0',
                            subgraphFlowId: 'subflow-1',
                            subgraphFlowName: 'Subflow 1',
                            nodeMetadataMap: {
                                llmAgentflow_0: {
                                    name: 'llmAgentflow',
                                    label: 'LLM 1',
                                    previousNodeIds: []
                                }
                            }
                        },
                        {
                            executeFlowNodeId: 'executeFlowAgentflow_1',
                            subgraphFlowId: 'subflow-2',
                            subgraphFlowName: 'Subflow 2',
                            nodeMetadataMap: {
                                directReplyAgentflow_0: {
                                    name: 'directReplyAgentflow',
                                    label: 'Direct Reply',
                                    previousNodeIds: []
                                }
                            }
                        }
                    ]

                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Parent start
                    nodeStatusStreamer.streamNodeStatus('startAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, [])

                    // First subgraph
                    nodeStatusStreamer.streamNodeStatus('llmAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, ['executeFlowAgentflow_0'])

                    // Second subgraph
                    nodeStatusStreamer.streamNodeStatus('directReplyAgentflow_0', 'FINISHED', { output: {}, state: {} }, undefined, ['executeFlowAgentflow_1'])

                    const executedData = nodeStatusStreamer.getExecutedData()

                    expect(executedData.length).toBe(3)

                    // First subgraph node
                    expect(executedData[1].nodeId).toBe('llmAgentflow_0')
                    expect(executedData[1].subgraphFlowId).toBe('subflow-1')

                    // Second subgraph node
                    expect(executedData[2].nodeId).toBe('directReplyAgentflow_0')
                    expect(executedData[2].subgraphFlowId).toBe('subflow-2')
                    // Should connect to last node of first subgraph
                    expect(executedData[2].previousNodeIds).toEqual(['llmAgentflow_0'])
                })
            })

            describe('Fallback Behavior', () => {
                it('should create basic context when namespace provided but no metadata found', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        startAgentflow_0: {
                            name: 'startAgentflow',
                            label: 'Start',
                            previousNodeIds: []
                        }
                    }

                    // No subgraph metadata
                    nodeStatusStreamer = new NodeStatusStreamer(
                        mockStreamer,
                        'test-chat-id',
                        nodeMetadataMap,
                        []  // empty subgraph metadata
                    )

                    // Stream with namespace but no matching metadata
                    nodeStatusStreamer.streamNodeStatus(
                        'unknownNode_0',
                        'FINISHED',
                        { output: {}, state: {} },
                        undefined,
                        ['unknownExecuteFlow_0']
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Should still mark as subgraph node with fallback values
                    expect(executedData[0].isSubgraphNode).toBe(true)
                    expect(executedData[0].parentExecuteFlowNodeId).toBe('unknownExecuteFlow_0')
                    expect(executedData[0].subgraphFlowId).toBe('unknown')
                    expect(executedData[0].subgraphDepth).toBe(1)
                })
            })

            describe('Non-Streaming (API) Mode with Namespace', () => {
                it('should collect executedData for subgraph nodes even without SSE streamer', () => {
                    const nodeMetadataMap: NodeMetadataMap = {
                        executeFlowAgentflow_0: {
                            name: 'executeFlowAgentflow',
                            label: 'Execute Flow',
                            previousNodeIds: []
                        }
                    }

                    const subgraphMetadata: SubgraphMetadata[] = [{
                        executeFlowNodeId: 'executeFlowAgentflow_0',
                        subgraphFlowId: 'subflow-api',
                        subgraphFlowName: 'API Subflow',
                        nodeMetadataMap: {
                            llmAgentflow_0: {
                                name: 'llmAgentflow',
                                label: 'LLM',
                                previousNodeIds: []
                            }
                        }
                    }]

                    // Create streamer WITHOUT sseStreamer (simulates non-streaming API call)
                    nodeStatusStreamer = new NodeStatusStreamer(
                        undefined,  // no SSE streamer
                        'test-chat-id',
                        nodeMetadataMap,
                        subgraphMetadata
                    )

                    // Stream subgraph node with namespace
                    nodeStatusStreamer.streamNodeStatus(
                        'llmAgentflow_0',
                        'FINISHED',
                        { output: { content: 'api response' }, state: {} },
                        undefined,
                        ['executeFlowAgentflow_0']
                    )

                    const executedData = nodeStatusStreamer.getExecutedData()

                    // Should still collect the subgraph node data
                    expect(executedData.length).toBe(1)
                    expect(executedData[0].nodeId).toBe('llmAgentflow_0')
                    expect(executedData[0].isSubgraphNode).toBe(true)
                    expect(executedData[0].subgraphFlowId).toBe('subflow-api')
                    expect(executedData[0].data.output.content).toBe('api response')
                })
            })
        })
    })
}

// Run tests
nodeStatusStreamerTest()
