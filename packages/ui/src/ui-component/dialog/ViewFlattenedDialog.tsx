import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useEffect, useState } from 'react'
import PropTypes from 'prop-types'
import ReactFlow, { Controls, Background, useNodesState, useEdgesState, Handle, Position } from 'reactflow'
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

// Styled node wrapper
const NodeWrapper = styled(Box)<{ depth: number }>(({ theme, depth }) => {
    const colorIndex = Math.min(depth, DEPTH_COLORS.length - 1)
    const colors = DEPTH_COLORS[colorIndex]
    return {
        background: theme.palette.mode === 'dark' ? theme.palette.background.paper : '#fff',
        border: `2px solid ${colors.border}`,
        borderRadius: 8,
        padding: '8px 12px',
        minWidth: 150,
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        backgroundColor: colors.bg
    }
})

// Custom node component for flattened view
const FlattenedCanvasNode = ({ data }: { data: any }) => {
    const theme = useTheme()
    const { depth, originalId } = parseNodeId(data.nodeId || '')
    const isVirtualNode = data.name?.startsWith('__')

    return (
        <>
            <Handle type='target' position={Position.Left} style={{ background: '#555' }} />
            <NodeWrapper depth={depth}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {!isVirtualNode && (
                        <Box
                            sx={{
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                backgroundColor: 'white',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                border: '1px solid #ddd'
                            }}
                        >
                            <img
                                style={{ width: '80%', height: '80%', objectFit: 'contain' }}
                                src={`${getBaseURL()}/api/v1/node-icon/${data.name}`}
                                alt={data.name}
                                onError={(e) => {
                                    ;(e.target as HTMLImageElement).style.display = 'none'
                                }}
                            />
                        </Box>
                    )}
                    <Box>
                        <Typography
                            sx={{
                                fontSize: '0.75rem',
                                fontWeight: 600,
                                color: theme.palette.text.primary,
                                lineHeight: 1.2
                            }}
                        >
                            {data.label || data.name}
                        </Typography>
                        <Typography
                            sx={{
                                fontSize: '0.65rem',
                                color: theme.palette.text.secondary,
                                fontFamily: 'monospace'
                            }}
                        >
                            {originalId}
                        </Typography>
                    </Box>
                </Box>
                {depth > 0 && (
                    <Chip
                        label={`Depth ${depth}`}
                        size='small'
                        sx={{
                            mt: 0.5,
                            height: 16,
                            fontSize: '0.6rem',
                            backgroundColor: DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)].border,
                            color: 'white'
                        }}
                    />
                )}
            </NodeWrapper>
            <Handle type='source' position={Position.Right} style={{ background: '#555' }} />
        </>
    )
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
        if (!sourceData) return

        // Calculate max depth for the current view
        let currentMaxDepth = 0
        sourceData.nodes.forEach((node) => {
            const { depth } = parseNodeId(node.id)
            if (depth > currentMaxDepth) currentMaxDepth = depth
        })
        setMaxDepth(currentMaxDepth)

        // Transform nodes to use our custom node type
        const transformedNodes = sourceData.nodes.map((node, index) => {
            // Auto-layout nodes that don't have positions (virtual nodes)
            const hasPosition = node.position && (node.position.x !== 0 || node.position.y !== 0)
            const position = hasPosition ? node.position : { x: 100 + (index % 5) * 200, y: 100 + Math.floor(index / 5) * 150 }

            return {
                id: node.id,
                type: 'flattenedNode',
                position,
                data: {
                    ...node.data,
                    nodeId: node.id
                }
            }
        })

        // Transform edges
        const transformedEdges = sourceData.edges.map((edge) => ({
            id: edge.id,
            source: edge.source,
            target: edge.target,
            type: 'smoothstep',
            animated: false,
            style: { stroke: theme.palette.text.secondary, strokeWidth: 1.5 }
        }))

        setNodes(transformedNodes)
        setEdges(transformedEdges)
    }, [getFlattenedApi.data, viewMode, setNodes, setEdges, theme])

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
                            nodes={nodes}
                            edges={edges}
                            onNodesChange={onNodesChange}
                            onEdgesChange={onEdgesChange}
                            nodeTypes={nodeTypes}
                            nodesDraggable={true}
                            fitView
                            minZoom={0.1}
                            maxZoom={2}
                            defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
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
                                    Subgraphs
                                </Typography>
                                {data.subgraphMetadata.map((sg, idx) => (
                                    <Box key={idx} sx={{ mb: 0.5, pl: 1, borderLeft: 2, borderColor: 'primary.main' }}>
                                        <Typography variant='caption' fontWeight='500' display='block'>
                                            {sg.subgraphFlowName}
                                        </Typography>
                                        <Typography variant='caption' color='text.secondary' sx={{ fontFamily: 'monospace', fontSize: '0.65rem' }}>
                                            {sg.executeFlowNodeId}
                                        </Typography>
                                    </Box>
                                ))}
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
