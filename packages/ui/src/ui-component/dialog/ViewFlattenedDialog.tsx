import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import ReactFlow, { Controls, Background, useNodesState, useEdgesState, Handle, Position } from 'reactflow'
import dagre from 'dagre'
import 'reactflow/dist/style.css'

// material-ui
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography, Chip, CircularProgress, Alert } from '@mui/material'
import { useTheme, styled } from '@mui/material/styles'
import AccountTreeIcon from '@mui/icons-material/AccountTree'

// store
import { HIDE_CANVAS_DIALOG, SHOW_CANVAS_DIALOG } from '@/store/actions'

// API
import chatflowsApi from '@/api/chatflows'
import useApi from '@/hooks/useApi'

// Constants
import { getBaseURL } from '@/store/constant'

interface SubgraphMetadata {
    executeFlowNodeId: string
    subgraphFlowId: string
    subgraphFlowName: string
    sourceFlowId: string
}

interface FlattenedNode {
    id: string
    position: { x: number; y: number }
    data: {
        name: string
        label?: string
    }
}

interface FlattenedEdge {
    id: string
    source: string
    target: string
}

interface FlattenedResponse {
    originalFlowData: {
        nodes: FlattenedNode[]
        edges: FlattenedEdge[]
    }
    flattenedFlowData: {
        nodes: FlattenedNode[]
        edges: FlattenedEdge[]
    }
    subgraphMetadata: SubgraphMetadata[]
    filteredNodeIds?: string[]
    message?: string
}

// Depth colors for visual distinction
const DEPTH_COLORS = [
    { border: '#1976d2', bg: 'rgba(25, 118, 210, 0.08)' }, // Blue - depth 0 (main flow)
    { border: '#9c27b0', bg: 'rgba(156, 39, 176, 0.08)' }, // Purple - depth 1
    { border: '#ff9800', bg: 'rgba(255, 152, 0, 0.08)' }, // Orange - depth 2
    { border: '#4caf50', bg: 'rgba(76, 175, 80, 0.08)' }, // Green - depth 3
    { border: '#f44336', bg: 'rgba(244, 67, 54, 0.08)' } // Red - depth 4+
]

// Parse node ID to extract depth information
const parseNodeId = (nodeId: string) => {
    const parts = nodeId.split('$')
    return {
        depth: parts.length - 1,
        originalId: parts[parts.length - 1],
        executeFlowPath: parts.slice(0, -1)
    }
}

/**
 * Auto-layout using Dagre for hierarchical graph visualization
 * Creates a horizontal left-to-right layout
 */
const getLayoutedElements = (
    nodes: FlattenedNode[],
    edges: FlattenedEdge[],
    direction: 'LR' | 'TB' = 'LR'
): { nodes: FlattenedNode[]; edges: FlattenedEdge[] } => {
    const nodeWidth = 220
    const nodeHeight = 80

    const dagreGraph = new dagre.graphlib.Graph()
    dagreGraph.setDefaultEdgeLabel(() => ({}))

    // Configure the layout
    dagreGraph.setGraph({
        rankdir: direction, // LR = left-to-right, TB = top-to-bottom
        nodesep: 80, // Horizontal separation between nodes
        ranksep: 120, // Separation between ranks (columns in LR)
        marginx: 50,
        marginy: 50
    })

    // Add nodes to the dagre graph
    nodes.forEach((node) => {
        dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight })
    })

    // Add edges to the dagre graph
    edges.forEach((edge) => {
        dagreGraph.setEdge(edge.source, edge.target)
    })

    // Run the layout algorithm
    dagre.layout(dagreGraph)

    // Apply the calculated positions to nodes
    const layoutedNodes = nodes.map((node) => {
        const nodeWithPosition = dagreGraph.node(node.id)
        return {
            ...node,
            position: {
                // Dagre returns center positions, React Flow uses top-left
                x: nodeWithPosition.x - nodeWidth / 2,
                y: nodeWithPosition.y - nodeHeight / 2
            }
        }
    })

    return { nodes: layoutedNodes, edges }
}

// Styled node wrapper
// isHighlighted: undefined = no highlighting active, true = highlighted, false = dimmed
const NodeWrapper = styled(Box)<{ depth: number; isHighlighted?: boolean }>(({ theme, depth, isHighlighted }) => {
    const colorIndex = Math.min(depth, DEPTH_COLORS.length - 1)
    const colors = DEPTH_COLORS[colorIndex]
    const isActive = isHighlighted === true
    const isDimmed = isHighlighted === false

    return {
        background: theme.palette.mode === 'dark' ? theme.palette.background.paper : '#fff',
        border: `${isActive ? 3 : 2}px solid ${colors.border}`,
        borderRadius: 8,
        padding: '8px 12px',
        minWidth: 180,
        maxWidth: 240,
        boxShadow: isActive ? `0 0 16px 4px ${colors.border}` : '0 2px 8px rgba(0,0,0,0.1)',
        backgroundColor: colors.bg,
        opacity: isDimmed ? 0.35 : 1,
        transform: isActive ? 'scale(1.02)' : 'scale(1)',
        transition: 'all 0.2s ease'
    }
})

// Helper to get a readable label from node name
const getReadableLabel = (name: string, label?: string): string => {
    if (label) return label

    // Handle virtual nodes
    if (name === '__executeFlowInputTransformer') return 'Input Transformer'
    if (name === '__executeFlowOutputCollector') return 'Output Collector'

    // Convert camelCase/PascalCase to readable format
    // e.g., "llmAgentflow" -> "LLM", "conditionAgentflow" -> "Condition"
    const baseName = name.replace(/Agentflow$/i, '').replace(/Chatflow$/i, '')
    return baseName.charAt(0).toUpperCase() + baseName.slice(1)
}

// Custom node component for flattened view
const FlattenedCanvasNode = ({ data }: { data: any }) => {
    const theme = useTheme()
    const { depth, originalId } = parseNodeId(data.nodeId || '')
    const isVirtualNode = data.name?.startsWith('__')
    const readableLabel = getReadableLabel(data.name, data.label)
    const isSubgraphNode = depth > 0
    const isHighlighted = data.isHighlighted

    return (
        <>
            <Handle type='target' position={Position.Left} style={{ background: '#555' }} />
            <NodeWrapper depth={depth} isHighlighted={isHighlighted}>
                {/* Show subgraph flow name for subgraph nodes */}
                {isSubgraphNode && data.subgraphFlowName && (
                    <Typography
                        sx={{
                            fontSize: '0.6rem',
                            color: DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)].border,
                            fontWeight: 600,
                            mb: 0.5,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                        }}
                        title={data.subgraphFlowName}
                    >
                        {data.subgraphFlowName}
                    </Typography>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {!isVirtualNode && (
                        <Box
                            sx={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                backgroundColor: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid #ddd',
                                flexShrink: 0
                            }}
                        >
                            <img
                                style={{ width: '75%', height: '75%', objectFit: 'contain' }}
                                src={`${getBaseURL()}/api/v1/node-icon/${data.name}`}
                                alt={data.name}
                                onError={(e) => {
                                    ;(e.target as HTMLImageElement).style.display = 'none'
                                }}
                            />
                        </Box>
                    )}
                    {isVirtualNode && (
                        <Box
                            sx={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                backgroundColor: DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)].border,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                color: 'white',
                                fontSize: '0.7rem',
                                fontWeight: 'bold'
                            }}
                        >
                            {data.name === '__executeFlowInputTransformer' ? 'IN' : 'OUT'}
                        </Box>
                    )}
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography
                            sx={{
                                fontSize: '0.8rem',
                                fontWeight: 600,
                                color: theme.palette.text.primary,
                                lineHeight: 1.3,
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                            }}
                        >
                            {readableLabel}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.6rem',
                                color: theme.palette.text.secondary,
                                fontFamily: 'monospace',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                            }}
                        >
                            {originalId}
                        </Typography>
                    </Box>
                </Box>
            </NodeWrapper>
            <Handle type='source' position={Position.Right} style={{ background: '#555' }} />
        </>
    )
}

/**
 * Find which subgraph a node belongs to based on its ID prefix
 */
const findNodeSubgraph = (nodeId: string, subgraphMetadata: SubgraphMetadata[]): SubgraphMetadata | null => {
    // Check if the node ID starts with any executeFlowNodeId prefix
    for (const sg of subgraphMetadata) {
        if (nodeId.startsWith(sg.executeFlowNodeId + '$')) {
            return sg
        }
    }
    return null
}

const nodeTypes = { flattenedNode: FlattenedCanvasNode }

const ViewFlattenedDialog = ({ show, dialogProps, onCancel }) => {
    const portalElement = document.getElementById('portal')
    const dispatch = useDispatch()
    const theme = useTheme()
    const customization = useSelector((state: any) => state.customization)

    const [nodes, setNodes, onNodesChange] = useNodesState([])
    const [edges, setEdges, onEdgesChange] = useEdgesState([])
    const [viewMode, setViewMode] = useState<'flattened' | 'original'>('flattened')
    const [maxDepth, setMaxDepth] = useState(0)
    const [highlightedSubgraph, setHighlightedSubgraph] = useState<string | null>(null)

    const getFlattenedApi = useApi(chatflowsApi.getFlattenedChatflow)

    useEffect(() => {
        if (show && dialogProps?.chatflow?.id) {
            getFlattenedApi.request(dialogProps.chatflow.id)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, dialogProps?.chatflow?.id])

    useEffect(() => {
        if (show) dispatch({ type: SHOW_CANVAS_DIALOG })
        else dispatch({ type: HIDE_CANVAS_DIALOG })
        return () => dispatch({ type: HIDE_CANVAS_DIALOG })
    }, [show, dispatch])

    // Transform flow data for React Flow based on view mode
    useEffect(() => {
        const data: FlattenedResponse | null = getFlattenedApi.data
        if (!data) return

        const sourceData = viewMode === 'flattened' ? data.flattenedFlowData : data.originalFlowData
        if (!sourceData || !sourceData.nodes) return

        // Calculate max depth for the current view
        let currentMaxDepth = 0
        sourceData.nodes.forEach((node) => {
            const { depth } = parseNodeId(node.id)
            if (depth > currentMaxDepth) currentMaxDepth = depth
        })
        setMaxDepth(currentMaxDepth)

        // Use Dagre for layout in both views (horizontal left-to-right)
        const { nodes: layoutedNodes } = getLayoutedElements(sourceData.nodes, sourceData.edges, 'LR')

        // Transform nodes to use our custom node type
        const transformedNodes = layoutedNodes.map((node) => {
            // Find which subgraph this node belongs to (for flattened view)
            const nodeSubgraph = viewMode === 'flattened' ? findNodeSubgraph(node.id, data.subgraphMetadata || []) : null

            return {
                id: node.id,
                type: 'flattenedNode',
                position: node.position,
                data: {
                    ...node.data,
                    nodeId: node.id,
                    subgraphFlowName: nodeSubgraph?.subgraphFlowName,
                    executeFlowNodeId: nodeSubgraph?.executeFlowNodeId,
                    // undefined = no highlighting active, true = this node is highlighted, false = this node is dimmed
                    isHighlighted: highlightedSubgraph
                        ? node.id.startsWith(highlightedSubgraph + '$') ||
                          node.id === highlightedSubgraph // Include the output collector node
                        : undefined
                }
            }
        })

        // Transform edges - color based on source node depth, dim if not part of highlighted subgraph
        const transformedEdges = sourceData.edges.map((edge) => {
            const sourceDepth = parseNodeId(edge.source).depth
            const colorIndex = Math.min(sourceDepth, DEPTH_COLORS.length - 1)
            const edgeColor = DEPTH_COLORS[colorIndex].border

            // Check if this edge is part of the highlighted subgraph
            const isEdgeHighlighted = highlightedSubgraph
                ? edge.source.startsWith(highlightedSubgraph + '$') ||
                  edge.target.startsWith(highlightedSubgraph + '$') ||
                  edge.source === highlightedSubgraph ||
                  edge.target === highlightedSubgraph
                : undefined

            return {
                id: edge.id,
                source: edge.source,
                target: edge.target,
                type: 'smoothstep',
                animated: isEdgeHighlighted === true,
                style: {
                    stroke: edgeColor,
                    strokeWidth: isEdgeHighlighted === true ? 3 : 2,
                    opacity: isEdgeHighlighted === false ? 0.2 : 1
                }
            }
        })

        setNodes(transformedNodes)
        setEdges(transformedEdges)
    }, [getFlattenedApi.data, viewMode, setNodes, setEdges, theme, highlightedSubgraph])

    const data: FlattenedResponse | null = getFlattenedApi.data

    const component = show ? (
        <Dialog
            onClose={onCancel}
            open={show}
            fullWidth
            maxWidth='xl'
            PaperProps={{
                sx: { height: '90vh' }
            }}
            aria-labelledby='view-flattened-dialog-title'
        >
            <DialogTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }} id='view-flattened-dialog-title'>
                <AccountTreeIcon />
                <span>View Flow - {dialogProps?.chatflow?.name}</span>
                {data && !getFlattenedApi.loading && (
                    <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
                        <Chip
                            label={`Original: ${data.originalFlowData?.nodes?.length || 0}`}
                            size='small'
                            variant={viewMode === 'original' ? 'filled' : 'outlined'}
                            color={viewMode === 'original' ? 'primary' : 'default'}
                            onClick={() => setViewMode('original')}
                            sx={{ cursor: 'pointer' }}
                        />
                        <Chip
                            label={`Flattened: ${data.flattenedFlowData?.nodes?.length || 0}`}
                            size='small'
                            variant={viewMode === 'flattened' ? 'filled' : 'outlined'}
                            color={viewMode === 'flattened' ? 'primary' : 'default'}
                            onClick={() => setViewMode('flattened')}
                            sx={{ cursor: 'pointer' }}
                        />
                        <Chip label={`Subgraphs: ${data.subgraphMetadata?.length || 0}`} size='small' color='secondary' />
                    </Box>
                )}
            </DialogTitle>
            <DialogContent sx={{ p: 0, position: 'relative' }}>
                {getFlattenedApi.loading && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                        <CircularProgress />
                    </Box>
                )}

                {getFlattenedApi.error && (
                    <Alert severity='error' sx={{ m: 2 }}>
                        Error loading flattened flow: {getFlattenedApi.error?.message || 'Unknown error'}
                    </Alert>
                )}

                {data?.message && (
                    <Alert severity='info' sx={{ m: 2 }}>
                        {data.message}
                    </Alert>
                )}

                {data && !getFlattenedApi.loading && (
                    <Box sx={{ height: '100%', width: '100%' }}>
                        <ReactFlow
                            key={viewMode} // Force re-mount when switching views to trigger fitView
                            nodes={nodes}
                            edges={edges}
                            onNodesChange={onNodesChange}
                            onEdgesChange={onEdgesChange}
                            nodeTypes={nodeTypes}
                            nodesDraggable={true}
                            fitView
                            fitViewOptions={{ padding: 0.2 }}
                            minZoom={0.1}
                            maxZoom={2}
                        >
                            <Controls className={customization.isDarkMode ? 'dark-mode-controls' : ''} />
                            <Background color='#aaa' gap={16} />
                        </ReactFlow>

                        {/* Legend - only show if there are depths to display */}
                        {maxDepth >= 0 && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    bottom: 16,
                                    right: 16,
                                    p: 1.5,
                                    bgcolor: 'background.paper',
                                    borderRadius: 1,
                                    boxShadow: 2,
                                    zIndex: 10
                                }}
                            >
                                <Typography variant='caption' fontWeight='bold' display='block' mb={0.5}>
                                    Depth Legend
                                </Typography>
                                {DEPTH_COLORS.slice(0, maxDepth + 1).map((color, i) => (
                                    <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                                        <Box sx={{ width: 12, height: 12, bgcolor: color.border, borderRadius: '2px' }} />
                                        <Typography variant='caption'>
                                            {i === 0 ? 'Main Flow' : `Subgraph Depth ${i}`}
                                        </Typography>
                                    </Box>
                                ))}
                            </Box>
                        )}

                        {/* Subgraph Info - only show in flattened view when there are subgraphs */}
                        {viewMode === 'flattened' && data.subgraphMetadata && data.subgraphMetadata.length > 0 && (
                            <Box
                                sx={{
                                    position: 'absolute',
                                    top: 16,
                                    right: 16,
                                    p: 1.5,
                                    bgcolor: 'background.paper',
                                    borderRadius: 1,
                                    boxShadow: 2,
                                    zIndex: 10,
                                    maxWidth: 280,
                                    maxHeight: 200,
                                    overflow: 'auto'
                                }}
                            >
                                <Typography variant='caption' fontWeight='bold' display='block' mb={0.5}>
                                    Subgraphs (hover to highlight)
                                </Typography>
                                {data.subgraphMetadata.map((sg, idx) => {
                                    const sgDepth = parseNodeId(sg.executeFlowNodeId + '$dummy').depth
                                    const colorIndex = Math.min(sgDepth + 1, DEPTH_COLORS.length - 1)
                                    const borderColor = DEPTH_COLORS[colorIndex].border

                                    return (
                                        <Box
                                            key={idx}
                                            sx={{
                                                mb: 0.5,
                                                pl: 1,
                                                py: 0.5,
                                                borderLeft: 3,
                                                borderColor: borderColor,
                                                cursor: 'pointer',
                                                borderRadius: '0 4px 4px 0',
                                                transition: 'background-color 0.2s',
                                                backgroundColor:
                                                    highlightedSubgraph === sg.executeFlowNodeId
                                                        ? DEPTH_COLORS[colorIndex].bg
                                                        : 'transparent',
                                                '&:hover': {
                                                    backgroundColor: DEPTH_COLORS[colorIndex].bg
                                                }
                                            }}
                                            onMouseEnter={() => setHighlightedSubgraph(sg.executeFlowNodeId)}
                                            onMouseLeave={() => setHighlightedSubgraph(null)}
                                        >
                                            <Typography variant='caption' fontWeight='500' display='block'>
                                                {sg.subgraphFlowName}
                                            </Typography>
                                            <Typography
                                                variant='caption'
                                                color='text.secondary'
                                                sx={{ fontFamily: 'monospace', fontSize: '0.6rem' }}
                                            >
                                                replaces: {sg.executeFlowNodeId}
                                            </Typography>
                                        </Box>
                                    )
                                })}
                            </Box>
                        )}
                    </Box>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onCancel}>Close</Button>
            </DialogActions>
        </Dialog>
    ) : null

    return createPortal(component, portalElement!)
}

ViewFlattenedDialog.propTypes = {
    show: PropTypes.bool,
    dialogProps: PropTypes.object,
    onCancel: PropTypes.func
}

export default ViewFlattenedDialog
