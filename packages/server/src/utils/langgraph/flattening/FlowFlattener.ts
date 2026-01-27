/**
 * FlowFlattener - Expands ExecuteFlow nodes before graph compilation
 *
 * Instead of embedding compiled subgraphs at runtime, this class expands
 * all ExecuteFlow nodes into their constituent nodes BEFORE the graph is built.
 * The result is a flat graph where all nodes are directly visible to LangGraph.
 *
 * Benefits:
 * 1. LangGraph sees all nodes directly - proper namespace/streaming support
 * 2. Subgraph info (parentExecuteFlowNodeId, subgraphDepth) is encoded in node IDs
 * 3. Simpler debugging - all nodes visible in the compiled graph
 * 4. No runtime overhead for subgraph invocation
 */

import { IReactFlowObject, IReactFlowNode, IReactFlowEdge } from '../../../Interface'
import { NativeGraphBuildContext } from '../state/annotation'
import { FlowDataFilter } from '../FlowDataFilter'
import { SubgraphMetadata, NodeMetadataMap } from '../execution/types'
import { buildNodeMetadataMap } from '../streaming/nodeStatusStreamer'
import { buildPrefixedId, NODE_ID_SEPARATOR } from './nodeIdUtils'
import logger from '../../../utils/logger'

/**
 * Result of flattening operation
 */
export interface FlattenResult {
    /** The flattened flow data with all ExecuteFlow nodes expanded */
    flowData: IReactFlowObject
    /** Metadata for all subgraphs (for UI streaming and tracking) */
    subgraphMetadata: SubgraphMetadata[]
}

/**
 * Internal result of expanding a single ExecuteFlow node
 */
interface ExpandResult {
    /** Prefixed nodes from the subflow */
    nodes: IReactFlowNode[]
    /** Prefixed edges from the subflow */
    edges: IReactFlowEdge[]
    /** Entry node IDs in the subflow (prefixed) - nodes that should receive incoming edges */
    entryNodeIds: string[]
    /** Terminal node IDs in the subflow (prefixed) - nodes that should connect to ExecuteFlow's successors */
    terminalNodeIds: string[]
    /** Metadata for this subgraph */
    metadata: SubgraphMetadata
    /** Nested subgraph metadata (from recursive flattening) */
    nestedMetadata: SubgraphMetadata[]
}

/**
 * FlowFlattener class
 *
 * Transforms a flow with ExecuteFlow nodes into a flat graph where all
 * subflow nodes are directly embedded with prefixed IDs.
 */
export class FlowFlattener {
    private appDataSource: any
    private databaseEntities: any
    private flowDataFilter: FlowDataFilter

    constructor(appDataSource: any, databaseEntities: any) {
        this.appDataSource = appDataSource
        this.databaseEntities = databaseEntities
        this.flowDataFilter = new FlowDataFilter()
    }

    /**
     * Flatten a flow by expanding all ExecuteFlow nodes
     *
     * @param flowData - The original flow data
     * @param chatflowId - The ID of the flow being flattened
     * @param parentFlowStack - Stack of parent flow IDs (for circular dependency detection)
     * @returns FlattenResult with flattened flow data and metadata
     */
    async flatten(
        flowData: IReactFlowObject,
        chatflowId: string,
        parentFlowStack: string[] = []
    ): Promise<FlattenResult> {
        logger.info(`[FlowFlattener] Starting flattening for flow ${chatflowId}`)

        // Track all subgraph metadata
        const allSubgraphMetadata: SubgraphMetadata[] = []

        // Create mutable copies of nodes and edges
        let flattenedNodes: IReactFlowNode[] = []
        let flattenedEdges: IReactFlowEdge[] = []

        // Process each node
        for (const node of flowData.nodes) {
            if (node.data.name === 'executeFlowAgentflow') {
                // Expand this ExecuteFlow node
                const expandResult = await this.expandExecuteFlowNode(
                    node,
                    chatflowId,
                    parentFlowStack
                )

                // Add expanded nodes (don't add the ExecuteFlow node itself)
                flattenedNodes.push(...expandResult.nodes)
                flattenedEdges.push(...expandResult.edges)

                // Reconnect edges: edges TO this ExecuteFlow -> subflow entry nodes
                //                  edges FROM this ExecuteFlow -> from subflow terminal nodes
                const reconnectedEdges = this.reconnectEdges(
                    flowData.edges,
                    node.id,
                    expandResult.entryNodeIds,
                    expandResult.terminalNodeIds
                )
                flattenedEdges.push(...reconnectedEdges)

                // Collect metadata
                allSubgraphMetadata.push(expandResult.metadata)
                allSubgraphMetadata.push(...expandResult.nestedMetadata)
            } else {
                // Regular node - keep as-is
                flattenedNodes.push(node)
            }
        }

        // Add edges that don't involve ExecuteFlow nodes (they're already added via reconnectEdges)
        const executeFlowNodeIds = new Set(
            flowData.nodes
                .filter(n => n.data.name === 'executeFlowAgentflow')
                .map(n => n.id)
        )
        for (const edge of flowData.edges) {
            if (!executeFlowNodeIds.has(edge.source) && !executeFlowNodeIds.has(edge.target)) {
                flattenedEdges.push(edge)
            }
        }

        // Deduplicate edges (reconnectEdges might create duplicates)
        flattenedEdges = this.deduplicateEdges(flattenedEdges)

        logger.info(`[FlowFlattener] Flattening complete: ${flattenedNodes.length} nodes, ${flattenedEdges.length} edges, ${allSubgraphMetadata.length} subgraphs`)

        // DEBUG: Log all flattened node IDs
        console.log(`\n[DEBUG FlowFlattener] ========== FLATTEN COMPLETE ==========`)
        console.log(`[DEBUG FlowFlattener] Flattened nodes (${flattenedNodes.length}):`)
        flattenedNodes.forEach(n => console.log(`  - ${n.id} (${n.data.name})`))
        console.log(`[DEBUG FlowFlattener] Subgraph metadata (${allSubgraphMetadata.length}):`)
        allSubgraphMetadata.forEach(m => console.log(`  - executeFlowNodeId: ${m.executeFlowNodeId}, subgraphFlowId: ${m.subgraphFlowId}`))
        console.log(`[DEBUG FlowFlattener] ==============================================\n`)

        return {
            flowData: {
                nodes: flattenedNodes,
                edges: flattenedEdges,
                viewport: flowData.viewport
            },
            subgraphMetadata: allSubgraphMetadata
        }
    }

    /**
     * Expand a single ExecuteFlow node into its subflow nodes
     */
    private async expandExecuteFlowNode(
        executeFlowNode: IReactFlowNode,
        sourceFlowId: string,
        parentFlowStack: string[]
    ): Promise<ExpandResult> {
        const executeFlowNodeId = executeFlowNode.id
        const selectedFlowId = executeFlowNode.data.inputs?.executeFlowSelectedFlow as string

        if (!selectedFlowId) {
            throw new Error(`ExecuteFlow node ${executeFlowNodeId} has no selectedFlow configured`)
        }

        // Check for circular dependencies
        const currentStack = [...parentFlowStack, sourceFlowId]
        if (currentStack.includes(selectedFlowId)) {
            const cycle = [...currentStack, selectedFlowId].join(' → ')
            throw new Error(
                `Circular dependency detected: ${cycle}. ` +
                `ExecuteFlow node ${executeFlowNodeId} in flow ${sourceFlowId} cannot execute flow ${selectedFlowId} ` +
                `because it would create a circular reference.`
            )
        }

        logger.info(`[FlowFlattener] Expanding ExecuteFlow ${executeFlowNodeId}: loading flow ${selectedFlowId}`)

        // Load the subflow from database
        const selectedFlow = await this.appDataSource.getRepository(this.databaseEntities['ChatFlow']).findOne({
            where: { id: selectedFlowId }
        })

        if (!selectedFlow) {
            throw new Error(`Flow with ID ${selectedFlowId} not found`)
        }

        // Parse and filter the subflow
        const subflowData: IReactFlowObject = JSON.parse(selectedFlow.flowData)
        const filterResult = this.flowDataFilter.filterUIOnlyNodes(subflowData)
        const filteredSubflow = filterResult.flowData

        logger.debug(`[FlowFlattener] Subflow "${selectedFlow.name}" loaded: ${filteredSubflow.nodes.length} nodes, ${filteredSubflow.edges.length} edges`)

        // Recursively flatten the subflow (handles nested ExecuteFlow nodes)
        const nestedFlattenResult = await this.flatten(
            filteredSubflow,
            selectedFlowId,
            currentStack
        )

        // Find and remove the start node from the subflow
        // Subflow start nodes should be skipped - edges will be redirected to their successors
        const { nodesWithoutStart, edgesWithoutStart, entryNodeIds } = this.removeStartNode(
            nestedFlattenResult.flowData.nodes,
            nestedFlattenResult.flowData.edges
        )

        // Prefix all node IDs with the ExecuteFlow node ID
        logger.debug(`[FlowFlattener] Prefixing ${nodesWithoutStart.length} nodes with '${executeFlowNodeId}$'`)
        const { nodes: prefixedNodes, edges: prefixedEdges, idMap } = this.prefixNodeIds(
            nodesWithoutStart,
            edgesWithoutStart,
            executeFlowNodeId
        )
        logger.debug(`[FlowFlattener] After prefixing: ${prefixedNodes.map(n => n.id).join(', ')}`)

        // Prefix the entry node IDs
        const prefixedEntryNodeIds = entryNodeIds.map(id => idMap.get(id) || buildPrefixedId(executeFlowNodeId, id))

        // Find terminal nodes
        const terminalNodeIds = this.findTerminalNodeIds(prefixedNodes, prefixedEdges)

        // Check if we need an input transformer node
        const executeFlowInput = executeFlowNode.data.inputs?.executeFlowInput as string | undefined
        let finalNodes = prefixedNodes
        let finalEdges = prefixedEdges
        let finalEntryNodeIds = prefixedEntryNodeIds

        if (executeFlowInput) {
            // Create and insert the input transformer node
            // It connects to all entry nodes (successors of the removed start node)
            const { transformerNode, newEdges, transformerId } = this.createInputTransformerNode(
                executeFlowNodeId,
                executeFlowInput,
                prefixedEntryNodeIds,
                prefixedEdges
            )
            finalNodes = [transformerNode, ...prefixedNodes]
            finalEdges = newEdges
            finalEntryNodeIds = [transformerId]
        }

        // Add output collector node
        // This node uses the original ExecuteFlow node ID so its output is stored
        // under that key, allowing {{executeFlowAgentflow_0}} references to work
        const { collectorNode, collectorEdges, collectorId } = this.createOutputCollectorNode(
            executeFlowNodeId,
            terminalNodeIds,
            finalEdges
        )
        finalNodes = [...finalNodes, collectorNode]
        finalEdges = collectorEdges
        const finalTerminalNodeIds = [collectorId]

        // Build node metadata map for this subgraph (using original IDs for display)
        // Note: Include start node in metadata for display purposes even though it's removed from graph
        const nodeMetadataMap = this.buildSubgraphNodeMetadataMap(
            filteredSubflow.nodes,
            filteredSubflow.edges,
            executeFlowNodeId
        )

        // Create metadata for this subgraph
        const metadata: SubgraphMetadata = {
            executeFlowNodeId,
            subgraphFlowId: selectedFlowId,
            subgraphFlowName: selectedFlow.name,
            nodeMetadataMap,
            sourceFlowId
        }

        // Update nested metadata to reflect the new hierarchy
        // The nested ExecuteFlow nodes are now prefixed, so we need to update their executeFlowNodeId
        // and nodeMetadataMap keys to use the prefixed IDs
        const nestedMetadata = nestedFlattenResult.subgraphMetadata.map(nested => {
            // Prefix the executeFlowNodeId
            const prefixedExecuteFlowNodeId = buildPrefixedId(executeFlowNodeId, nested.executeFlowNodeId)

            // Prefix the nodeMetadataMap keys
            const prefixedNodeMetadataMap: NodeMetadataMap = {}
            for (const [key, value] of Object.entries(nested.nodeMetadataMap)) {
                const prefixedKey = buildPrefixedId(executeFlowNodeId, key)
                prefixedNodeMetadataMap[prefixedKey] = {
                    ...value,
                    previousNodeIds: value.previousNodeIds.map(id => buildPrefixedId(executeFlowNodeId, id))
                }
            }

            return {
                ...nested,
                executeFlowNodeId: prefixedExecuteFlowNodeId,
                nodeMetadataMap: prefixedNodeMetadataMap
            }
        })

        logger.info(`[FlowFlattener] ExecuteFlow ${executeFlowNodeId} expanded: ${finalNodes.length} nodes, ${finalTerminalNodeIds.length} terminal nodes, ${finalEntryNodeIds.length} entry nodes`)

        return {
            nodes: finalNodes,
            edges: finalEdges,
            entryNodeIds: finalEntryNodeIds,
            terminalNodeIds: finalTerminalNodeIds,
            metadata,
            nestedMetadata
        }
    }

    /**
     * Remove the start node from a subflow and return the entry nodes (its successors)
     *
     * The start node of a subflow is just an entry point with no logic.
     * We remove it and redirect incoming edges to its successors.
     */
    private removeStartNode(
        nodes: IReactFlowNode[],
        edges: IReactFlowEdge[]
    ): { nodesWithoutStart: IReactFlowNode[]; edgesWithoutStart: IReactFlowEdge[]; entryNodeIds: string[] } {
        const startNode = this.findStartNode(nodes)
        const startNodeId = startNode.id

        // Find all edges FROM the start node (these point to entry nodes)
        const entryNodeIds = edges
            .filter(edge => edge.source === startNodeId)
            .map(edge => edge.target)

        // Remove the start node
        const nodesWithoutStart = nodes.filter(node => node.id !== startNodeId)

        // Remove edges TO and FROM the start node
        const edgesWithoutStart = edges.filter(
            edge => edge.source !== startNodeId && edge.target !== startNodeId
        )

        logger.debug(`[FlowFlattener] Removed start node ${startNodeId}, entry nodes: ${entryNodeIds.join(', ')}`)

        return { nodesWithoutStart, edgesWithoutStart, entryNodeIds }
    }

    /**
     * Prefix all node IDs and edge references with the ExecuteFlow node ID
     */
    private prefixNodeIds(
        nodes: IReactFlowNode[],
        edges: IReactFlowEdge[],
        prefix: string
    ): { nodes: IReactFlowNode[]; edges: IReactFlowEdge[]; idMap: Map<string, string> } {
        // Create a mapping from old IDs to new prefixed IDs
        const idMap = new Map<string, string>()
        for (const node of nodes) {
            idMap.set(node.id, buildPrefixedId(prefix, node.id))
        }

        // Prefix node IDs
        const prefixedNodes: IReactFlowNode[] = nodes.map(node => ({
            ...node,
            id: idMap.get(node.id)!
        }))

        // Prefix edge source and target references
        const prefixedEdges: IReactFlowEdge[] = edges.map(edge => ({
            ...edge,
            id: `${prefix}${NODE_ID_SEPARATOR}${edge.id}`,
            source: idMap.get(edge.source) || edge.source,
            target: idMap.get(edge.target) || edge.target
        }))

        return { nodes: prefixedNodes, edges: prefixedEdges, idMap }
    }

    /**
     * Reconnect edges at ExecuteFlow boundaries
     *
     * - Edges pointing TO the ExecuteFlow -> point to each subflow entry node
     * - Edges pointing FROM the ExecuteFlow -> originate from subflow terminal nodes
     */
    private reconnectEdges(
        parentEdges: IReactFlowEdge[],
        executeFlowId: string,
        subflowEntryIds: string[],
        subflowTerminalIds: string[]
    ): IReactFlowEdge[] {
        const reconnectedEdges: IReactFlowEdge[] = []

        for (const edge of parentEdges) {
            if (edge.target === executeFlowId) {
                // Edge pointing TO ExecuteFlow -> point to each subflow entry node
                for (const entryId of subflowEntryIds) {
                    reconnectedEdges.push({
                        ...edge,
                        id: `reconnect_to_${entryId}_${edge.id}`,
                        target: entryId
                    })
                }
            } else if (edge.source === executeFlowId) {
                // Edge pointing FROM ExecuteFlow -> from each terminal node
                for (const terminalId of subflowTerminalIds) {
                    reconnectedEdges.push({
                        ...edge,
                        id: `reconnect_from_${terminalId}_${edge.id}`,
                        source: terminalId
                    })
                }
            }
        }

        return reconnectedEdges
    }

    /**
     * Find the start node in a flow
     */
    private findStartNode(nodes: IReactFlowNode[]): IReactFlowNode {
        const startNodeNames = ['startAgentflow', 'unbluBotStartAgentflow']

        // Check for explicit start nodes (may have prefixed IDs, so check original name)
        const startNode = nodes.find(node => startNodeNames.includes(node.data.name))
        if (startNode) {
            return startNode
        }

        // Fallback: find node with no incoming edges
        throw new Error('No start node found in subflow')
    }

    /**
     * Find terminal node IDs (nodes with no outgoing edges)
     */
    private findTerminalNodeIds(nodes: IReactFlowNode[], edges: IReactFlowEdge[]): string[] {
        const nodeIdsWithOutgoingEdges = new Set(edges.map(edge => edge.source))
        return nodes
            .filter(node => !nodeIdsWithOutgoingEdges.has(node.id))
            .map(node => node.id)
    }

    /**
     * Create an input transformer node that resolves executeFlowInput templates
     *
     * This virtual node is inserted before the subflow entry nodes when
     * executeFlowInput is configured. It resolves template variables and
     * updates __userInput for the subflow nodes.
     */
    private createInputTransformerNode(
        executeFlowNodeId: string,
        executeFlowInput: string,
        entryNodeIds: string[],
        subflowEdges: IReactFlowEdge[]
    ): { transformerNode: IReactFlowNode; newEdges: IReactFlowEdge[]; transformerId: string } {
        const transformerNodeId = buildPrefixedId(executeFlowNodeId, '__inputTransformer')

        // Create the transformer node
        // Note: We use `as unknown as IReactFlowNode` because this is a virtual node
        // that doesn't need all the UI-related properties (position, dimensions, etc.)
        // It will be processed by nodeFactory.ts which only uses the data field
        const transformerNode = {
            id: transformerNodeId,
            position: { x: 0, y: 0 },
            type: 'customNode',
            data: {
                id: transformerNodeId,
                name: '__executeFlowInputTransformer',
                label: 'Input Transformer',
                type: '__executeFlowInputTransformer',
                inputs: {
                    executeFlowInput,
                    executeFlowNodeId
                },
                inputAnchors: [],
                inputParams: [],
                outputAnchors: []
            }
        } as unknown as IReactFlowNode

        // Create edges from transformer to all entry nodes
        const transformerEdges = entryNodeIds.map(entryId => ({
            id: `${transformerNodeId}_to_${entryId}`,
            source: transformerNodeId,
            sourceHandle: `${transformerNodeId}-output-0`,
            target: entryId,
            targetHandle: `${entryId}-input-0`,
            type: 'buttonedge',
            data: { label: '' }
        } as IReactFlowEdge))

        // Keep all existing subflow edges and add transformer edges
        const newEdges = [...subflowEdges, ...transformerEdges]

        return {
            transformerNode,
            newEdges,
            transformerId: transformerNodeId
        }
    }

    /**
     * Create an output collector node that aggregates subflow output
     *
     * This node uses the original ExecuteFlow node ID (unprefixed) so that
     * its output is stored under that key in __nodeOutputs. This allows
     * parent flows to reference the ExecuteFlow output via {{executeFlowAgentflow_0}}.
     */
    private createOutputCollectorNode(
        executeFlowNodeId: string,
        terminalNodeIds: string[],
        subflowEdges: IReactFlowEdge[]
    ): { collectorNode: IReactFlowNode; collectorEdges: IReactFlowEdge[]; collectorId: string } {
        // Use the original ExecuteFlow node ID (not prefixed!)
        // This ensures output is stored under the expected key
        const collectorNodeId = executeFlowNodeId

        // Create the collector node
        const collectorNode = {
            id: collectorNodeId,
            position: { x: 0, y: 0 },
            type: 'customNode',
            data: {
                id: collectorNodeId,
                name: '__executeFlowOutputCollector',
                label: `Output Collector (${executeFlowNodeId})`,
                type: '__executeFlowOutputCollector',
                inputs: {
                    executeFlowNodeId,
                    terminalNodeIds // List of nodes whose output to collect
                },
                inputAnchors: [],
                inputParams: [],
                outputAnchors: []
            }
        } as unknown as IReactFlowNode

        // Create edges from all terminal nodes to the collector
        const collectorEdges = terminalNodeIds.map(terminalId => ({
            id: `${terminalId}_to_${collectorNodeId}`,
            source: terminalId,
            sourceHandle: `${terminalId}-output-0`,
            target: collectorNodeId,
            targetHandle: `${collectorNodeId}-input-0`,
            type: 'buttonedge',
            data: { label: '' }
        } as IReactFlowEdge))

        // Keep all existing subflow edges and add collector edges
        const newEdges = [...subflowEdges, ...collectorEdges]

        return {
            collectorNode,
            collectorEdges: newEdges,
            collectorId: collectorNodeId
        }
    }

    /**
     * Build node metadata map for a subgraph
     *
     * The map uses PREFIXED node IDs as keys (to match the flattened graph),
     * but stores the original display information.
     */
    private buildSubgraphNodeMetadataMap(
        originalNodes: IReactFlowNode[],
        originalEdges: IReactFlowEdge[],
        executeFlowNodeId: string
    ): NodeMetadataMap {
        // First build the map with original IDs
        const originalMap = buildNodeMetadataMap(originalNodes, originalEdges)

        // Then create a new map with prefixed IDs
        const prefixedMap: NodeMetadataMap = {}
        for (const [originalId, metadata] of Object.entries(originalMap)) {
            const prefixedId = buildPrefixedId(executeFlowNodeId, originalId)
            prefixedMap[prefixedId] = {
                ...metadata,
                // Keep previousNodeIds as prefixed IDs
                previousNodeIds: metadata.previousNodeIds.map(id =>
                    buildPrefixedId(executeFlowNodeId, id)
                )
            }
        }

        return prefixedMap
    }

    /**
     * Remove duplicate edges (based on source-target pair)
     */
    private deduplicateEdges(edges: IReactFlowEdge[]): IReactFlowEdge[] {
        const seen = new Set<string>()
        const unique: IReactFlowEdge[] = []

        for (const edge of edges) {
            const key = `${edge.source}->${edge.target}`
            if (!seen.has(key)) {
                seen.add(key)
                unique.push(edge)
            }
        }

        return unique
    }
}
