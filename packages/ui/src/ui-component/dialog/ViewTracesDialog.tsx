import { createPortal } from 'react-dom'
import { useDispatch, useSelector } from 'react-redux'
import { useEffect, useState, useMemo, useCallback } from 'react'
import PropTypes from 'prop-types'
import ReactFlow, { Controls, Background, useNodesState, useEdgesState, Handle, Position } from 'reactflow'
import dagre from 'dagre'
import 'reactflow/dist/style.css'

// material-ui
import {
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Typography,
    Chip,
    CircularProgress,
    Alert,
    Divider,
    List,
    ListItem,
    ListItemButton,
    ListItemText,
    ListItemIcon,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Paper,
    IconButton,
    Tooltip,
    Collapse
} from '@mui/material'
import { useTheme, styled } from '@mui/material/styles'
import TimelineIcon from '@mui/icons-material/Timeline'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty'
import PauseCircleIcon from '@mui/icons-material/PauseCircle'
import PlayCircleIcon from '@mui/icons-material/PlayCircle'
import DeleteIcon from '@mui/icons-material/Delete'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import RefreshIcon from '@mui/icons-material/Refresh'

// store
import { HIDE_CANVAS_DIALOG, SHOW_CANVAS_DIALOG } from '@/store/actions'

// API
import chatflowsApi from '@/api/chatflows'
import useApi from '@/hooks/useApi'

// Constants
import { getBaseURL } from '@/store/constant'

// Observer components
import NodeObserver from '@/ui-component/observer/NodeObserver'

// =============================================================================
// Types
// =============================================================================

interface TraceStep {
    stepId: string
    nodeId: string
    nodeLabel: string
    nodeType?: string
    status: string
    startedAt: string
    completedAt?: string
    durationMs?: number
    input?: Record<string, any>
    output?: Record<string, any>
    stateBefore?: Record<string, any>
    stateAfter?: Record<string, any>
    error?: string
    subgraph?: {
        isSubgraphNode: boolean
        parentExecuteFlowNodeId?: string
        subgraphFlowId?: string
        subgraphDepth?: number
    }
    previousNodeIds: string[]
    /** Generic node-specific metadata (timing, usage, tools, etc.) */
    metadata?: Record<string, any>
}

interface ExecutionTrace {
    executionId: string
    chatId: string
    sessionId: string
    threadId: string
    chatflowId: string
    chatflowName?: string
    startedAt: string
    completedAt?: string
    totalDurationMs?: number
    status: string
    userInput?: string
    output?: any
    steps: TraceStep[]
    isResume: boolean
    initialState?: Record<string, any>
    finalState?: Record<string, any>
}

interface SessionTraces {
    sessionId: string
    chatflowId: string
    executions: ExecutionTrace[]
    firstExecutionAt: string
    lastExecutionAt: string
}

interface SessionSummary {
    sessionId: string
    chatflowId: string
    executionCount: number
    firstExecutionAt: string
    lastExecutionAt: string
    lastStatus: string
}

interface FlattenedNode {
    id: string
    position: { x: number; y: number }
    data: { name: string; label?: string }
}

interface FlattenedEdge {
    id: string
    source: string
    target: string
}

interface SubgraphMetadata {
    executeFlowNodeId: string
    subgraphFlowId: string
    subgraphFlowName: string
    sourceFlowId: string
}

interface FlattenedResponse {
    flattenedFlowData: { nodes: FlattenedNode[]; edges: FlattenedEdge[] }
    subgraphMetadata: SubgraphMetadata[]
}

// =============================================================================
// Constants
// =============================================================================

const DEPTH_COLORS = [
    { border: '#1976d2', bg: 'rgba(25, 118, 210, 0.08)' },
    { border: '#9c27b0', bg: 'rgba(156, 39, 176, 0.08)' },
    { border: '#ff9800', bg: 'rgba(255, 152, 0, 0.08)' },
    { border: '#4caf50', bg: 'rgba(76, 175, 80, 0.08)' },
    { border: '#f44336', bg: 'rgba(244, 67, 54, 0.08)' }
]

const STATUS_COLORS = {
    FINISHED: '#4caf50',
    ERROR: '#f44336',
    RUNNING: '#2196f3',
    STOPPED: '#ff9800',
    INTERRUPTED: '#9c27b0'
}

// =============================================================================
// Utility Functions
// =============================================================================

const parseNodeId = (nodeId: string) => {
    const parts = nodeId.split('$')
    return {
        depth: parts.length - 1,
        originalId: parts[parts.length - 1],
        executeFlowPath: parts.slice(0, -1)
    }
}

interface LayoutResult {
    nodes: Array<FlattenedNode & { position: { x: number; y: number } }>
    edges: FlattenedEdge[]
    groups: Map<string, { x: number; y: number; width: number; height: number; depth: number }>
}

const getLayoutedElements = (nodes: FlattenedNode[], edges: FlattenedEdge[]): LayoutResult => {
    const nodeWidth = 220
    const nodeHeight = 80

    // Use compound graph so Dagre knows about the group hierarchy
    const dagreGraph = new dagre.graphlib.Graph({ compound: true })
    dagreGraph.setDefaultEdgeLabel(() => ({}))
    dagreGraph.setGraph({
        rankdir: 'LR',
        nodesep: 80,      // Spacing between nodes in same rank
        ranksep: 120,     // Spacing between ranks
        marginx: 50,
        marginy: 50
    })

    // Collect all unique group keys (subgraph prefixes) with their depth
    const groupKeysWithDepth = new Map<string, number>()
    for (const node of nodes) {
        const { executeFlowPath } = parseNodeId(node.id)
        // Create group keys for each nesting level
        for (let i = 0; i < executeFlowPath.length; i++) {
            const groupKey = executeFlowPath.slice(0, i + 1).join('$')
            groupKeysWithDepth.set(groupKey, i + 1)
        }
    }

    // Add group nodes to Dagre (these are "cluster" nodes that contain child nodes)
    // Group nodes need extra padding for the visual border/header
    const groupPadding = 50
    for (const [groupKey, depth] of groupKeysWithDepth.entries()) {
        dagreGraph.setNode(`group_${groupKey}`, {
            clusterLabelPos: 'top',
            // These don't directly control size but signal to dagre this is a container
            paddingLeft: groupPadding,
            paddingRight: groupPadding,
            paddingTop: groupPadding + 24, // Extra for header label
            paddingBottom: groupPadding
        })

        // Set parent for nested groups (e.g., group_ef0$ef1's parent is group_ef0)
        const parts = groupKey.split('$')
        if (parts.length > 1) {
            const parentKey = parts.slice(0, -1).join('$')
            dagreGraph.setParent(`group_${groupKey}`, `group_${parentKey}`)
        }
    }

    // Add nodes and set their parent group
    nodes.forEach((node) => {
        dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight })

        // Set parent to the deepest group this node belongs to
        const { executeFlowPath } = parseNodeId(node.id)
        if (executeFlowPath.length > 0) {
            const parentGroupKey = executeFlowPath.join('$')
            dagreGraph.setParent(node.id, `group_${parentGroupKey}`)
        }
    })

    // Add edges
    edges.forEach((edge) => dagreGraph.setEdge(edge.source, edge.target))

    // Run layout - Dagre will now consider the compound structure
    dagre.layout(dagreGraph)

    // Extract group bounds from Dagre's layout
    const groups = new Map<string, { x: number; y: number; width: number; height: number; depth: number }>()
    for (const [groupKey, depth] of groupKeysWithDepth.entries()) {
        const groupNode = dagreGraph.node(`group_${groupKey}`)
        if (groupNode && groupNode.width && groupNode.height) {
            groups.set(groupKey, {
                x: groupNode.x - groupNode.width / 2,
                y: groupNode.y - groupNode.height / 2,
                width: groupNode.width,
                height: groupNode.height,
                depth
            })
        }
    }

    return {
        nodes: nodes.map((node) => {
            const pos = dagreGraph.node(node.id)
            return { ...node, position: { x: pos.x - nodeWidth / 2, y: pos.y - nodeHeight / 2 } }
        }),
        edges,
        groups
    }
}

const formatTimestamp = (iso: string) => {
    const date = new Date(iso)
    return date.toLocaleTimeString()
}

const formatDuration = (ms?: number) => {
    if (ms === undefined || ms === null) return '–'
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(2)}s`
}

/**
 * Get the duration for a trace step from node metadata.
 * Uses only metadata.timeMetadata.delta (actual node execution time).
 * The old stream-based durationMs is no longer used as it was inaccurate.
 */
const getStepDuration = (step: TraceStep): number | undefined => {
    // Use only timeMetadata.delta from node output (accurate node execution time)
    // Accept delta >= 0 because very fast nodes can complete in <1ms (delta=0)
    const metadataDelta = step.metadata?.timeMetadata?.delta
    if (metadataDelta !== undefined && metadataDelta >= 0) {
        return metadataDelta
    }
    // Return undefined if no timing metadata (UI will show "–")
    return undefined
}

const getStatusIcon = (status: string) => {
    switch (status) {
        case 'FINISHED':
            return <CheckCircleIcon sx={{ color: STATUS_COLORS.FINISHED }} fontSize='small' />
        case 'ERROR':
            return <ErrorIcon sx={{ color: STATUS_COLORS.ERROR }} fontSize='small' />
        case 'RUNNING':
            return <PlayCircleIcon sx={{ color: STATUS_COLORS.RUNNING }} fontSize='small' />
        case 'STOPPED':
            return <PauseCircleIcon sx={{ color: STATUS_COLORS.STOPPED }} fontSize='small' />
        case 'INTERRUPTED':
            return <HourglassEmptyIcon sx={{ color: STATUS_COLORS.INTERRUPTED }} fontSize='small' />
        default:
            return <HourglassEmptyIcon fontSize='small' />
    }
}

// =============================================================================
// Styled Components
// =============================================================================

const NodeWrapper = styled(Box)<{ depth: number; isHighlighted?: boolean }>(({ theme, depth, isHighlighted }) => {
    const colorIndex = Math.min(depth, DEPTH_COLORS.length - 1)
    const colors = DEPTH_COLORS[colorIndex]
    const isActive = isHighlighted === true
    const isDimmed = isHighlighted === false

    return {
        position: 'relative',
        background: theme.palette.mode === 'dark' ? theme.palette.background.paper : '#fff',
        border: `${isActive ? 3 : 2}px solid ${colors.border}`,
        borderRadius: 8,
        padding: '8px 12px',
        minWidth: 180,
        maxWidth: 240,
        boxShadow: isActive ? `0 0 16px 4px ${colors.border}` : '0 2px 8px rgba(0,0,0,0.1)',
        backgroundColor: isActive ? colors.bg : theme.palette.mode === 'dark' ? theme.palette.background.paper : '#fff',
        opacity: isDimmed ? 0.35 : 1,
        transform: isActive ? 'scale(1.05)' : 'scale(1)',
        transition: 'all 0.2s ease'
    }
})

// =============================================================================
// Custom Node Component
// =============================================================================

const TracesCanvasNode = ({ data }: { data: any }) => {
    const theme = useTheme()
    const { depth, originalId } = parseNodeId(data.nodeId || '')
    const isVirtualNode = data.name?.startsWith('__')
    const readableLabel = data.label || data.name?.replace(/Agentflow$/i, '').replace(/Chatflow$/i, '') || originalId
    const hasTraceData = data.hasTraceData
    const isClickable = hasTraceData && data.onNodeClick

    const handleClick = (e: React.MouseEvent) => {
        e.stopPropagation()
        if (data.onNodeClick) {
            data.onNodeClick(data.nodeId)
        }
    }

    return (
        <>
            <Handle type='target' position={Position.Left} style={{ background: '#555' }} />
            <NodeWrapper
                depth={depth}
                isHighlighted={data.isHighlighted}
                onClick={handleClick}
                sx={{
                    cursor: isClickable ? 'pointer' : 'default',
                    '&:hover': isClickable ? {
                        boxShadow: `0 0 8px 2px ${DEPTH_COLORS[Math.min(depth, DEPTH_COLORS.length - 1)].border}40`
                    } : {}
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {/* Execution status indicator */}
                    {hasTraceData && (
                        <Box
                            sx={{
                                position: 'absolute',
                                top: -4,
                                right: -4,
                                width: 12,
                                height: 12,
                                borderRadius: '50%',
                                bgcolor: data.traceStatus === 'ERROR' ? '#f44336' : '#4caf50',
                                border: '2px solid white',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.2)'
                            }}
                        />
                    )}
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

// =============================================================================
// Subgraph Group Node Component
// =============================================================================

const SubgraphGroupNode = ({ data }: { data: any }) => {
    const theme = useTheme()
    const depth = data.depth || 1
    const colorIndex = Math.min(depth, DEPTH_COLORS.length - 1)
    const colors = DEPTH_COLORS[colorIndex]

    return (
        <Box
            sx={{
                width: data.width || 400,
                height: data.height || 200,
                backgroundColor: theme.palette.mode === 'dark'
                    ? `${colors.border}15`
                    : colors.bg,
                border: `2px dashed ${colors.border}`,
                borderRadius: 2,
                position: 'relative',
                pointerEvents: 'none' // Allow clicking through to child nodes
            }}
        >
            {/* Header label */}
            <Box
                sx={{
                    position: 'absolute',
                    top: -12,
                    left: 16,
                    backgroundColor: theme.palette.background.paper,
                    px: 1.5,
                    py: 0.25,
                    borderRadius: 1,
                    border: `1px solid ${colors.border}`,
                    pointerEvents: 'auto'
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: colors.border,
                        whiteSpace: 'nowrap'
                    }}
                >
                    📂 {data.label || 'Subflow'}
                </Typography>
            </Box>
            {/* Depth indicator */}
            <Box
                sx={{
                    position: 'absolute',
                    top: -12,
                    right: 16,
                    backgroundColor: colors.border,
                    px: 1,
                    py: 0.25,
                    borderRadius: 1,
                    pointerEvents: 'auto'
                }}
            >
                <Typography
                    sx={{
                        fontSize: '0.6rem',
                        fontWeight: 600,
                        color: 'white',
                        whiteSpace: 'nowrap'
                    }}
                >
                    Depth {depth}
                </Typography>
            </Box>
        </Box>
    )
}

const nodeTypes = { tracesNode: TracesCanvasNode, subgraphGroup: SubgraphGroupNode }

// =============================================================================
// JSON Viewer Component
// =============================================================================

const JsonViewer = ({ data, title, defaultExpanded = false }: { data: any; title: string; defaultExpanded?: boolean }) => {
    const [expanded, setExpanded] = useState(defaultExpanded)
    const theme = useTheme()

    if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) return null

    return (
        <Box sx={{ mb: 1 }}>
            <Box
                sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}
                onClick={() => setExpanded(!expanded)}
            >
                {expanded ? <ExpandLessIcon fontSize='small' /> : <ExpandMoreIcon fontSize='small' />}
                <Typography variant='caption' fontWeight='bold'>
                    {title}
                </Typography>
            </Box>
            <Collapse in={expanded}>
                <Box
                    sx={{
                        mt: 0.5,
                        p: 1,
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.04)',
                        borderRadius: 1,
                        fontFamily: 'monospace',
                        fontSize: '0.7rem',
                        maxHeight: 200,
                        overflow: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word'
                    }}
                >
                    {JSON.stringify(data, null, 2)}
                </Box>
            </Collapse>
        </Box>
    )
}

// =============================================================================
// Performance Timeline Component
// =============================================================================

const PerformanceTimeline = ({ steps, totalDuration }: { steps: TraceStep[]; totalDuration?: number }) => {
    const theme = useTheme()

    if (!steps || steps.length === 0) return null

    // Calculate total duration from steps if not provided
    // Use getStepDuration to prefer accurate timing from metadata
    const total = totalDuration || steps.reduce((sum, s) => sum + (getStepDuration(s) || 0), 0)
    if (total === 0) return null

    return (
        <Box sx={{ mb: 2 }}>
            <Typography variant='caption' fontWeight='bold' display='block' mb={0.5}>
                Performance Timeline ({formatDuration(total)})
            </Typography>
            <Box sx={{ display: 'flex', height: 24, borderRadius: 1, overflow: 'hidden', bgcolor: 'divider' }}>
                {steps.map((step, idx) => {
                    const stepDuration = getStepDuration(step) || 0
                    const width = (stepDuration / total) * 100
                    if (width < 0.5) return null // Skip tiny segments

                    const colorIndex = step.subgraph?.subgraphDepth || 0
                    const color = DEPTH_COLORS[Math.min(colorIndex, DEPTH_COLORS.length - 1)].border

                    return (
                        <Tooltip
                            key={step.stepId}
                            title={`${step.nodeLabel}: ${formatDuration(stepDuration)}`}
                        >
                            <Box
                                sx={{
                                    width: `${width}%`,
                                    minWidth: 4,
                                    bgcolor: color,
                                    borderRight: '1px solid white',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    overflow: 'hidden',
                                    cursor: 'pointer',
                                    '&:hover': { opacity: 0.8 }
                                }}
                            >
                                {width > 15 && (
                                    <Typography
                                        sx={{
                                            fontSize: '0.6rem',
                                            color: 'white',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                            px: 0.5
                                        }}
                                    >
                                        {step.nodeLabel}
                                    </Typography>
                                )}
                            </Box>
                        </Tooltip>
                    )
                })}
            </Box>
        </Box>
    )
}

// =============================================================================
// State Diff Component
// =============================================================================

const StateDiff = ({ before, after, title }: { before?: Record<string, any>; after?: Record<string, any>; title: string }) => {
    const [expanded, setExpanded] = useState(false)
    const theme = useTheme()

    if (!before && !after) return null

    // Find changed, added, and removed keys
    const beforeKeys = new Set(Object.keys(before || {}))
    const afterKeys = new Set(Object.keys(after || {}))

    const added = [...afterKeys].filter(k => !beforeKeys.has(k))
    const removed = [...beforeKeys].filter(k => !afterKeys.has(k))
    const changed = [...beforeKeys].filter(k =>
        afterKeys.has(k) && JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])
    )
    const unchanged = [...beforeKeys].filter(k =>
        afterKeys.has(k) && JSON.stringify(before?.[k]) === JSON.stringify(after?.[k])
    )

    const hasChanges = added.length > 0 || removed.length > 0 || changed.length > 0

    return (
        <Box sx={{ mb: 1 }}>
            <Box
                sx={{ display: 'flex', alignItems: 'center', cursor: 'pointer', gap: 1 }}
                onClick={() => setExpanded(!expanded)}
            >
                {expanded ? <ExpandLessIcon fontSize='small' /> : <ExpandMoreIcon fontSize='small' />}
                <Typography variant='caption' fontWeight='bold'>
                    {title}
                </Typography>
                {hasChanges && (
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {added.length > 0 && <Chip label={`+${added.length}`} size='small' color='success' sx={{ height: 16, fontSize: '0.6rem' }} />}
                        {changed.length > 0 && <Chip label={`~${changed.length}`} size='small' color='warning' sx={{ height: 16, fontSize: '0.6rem' }} />}
                        {removed.length > 0 && <Chip label={`-${removed.length}`} size='small' color='error' sx={{ height: 16, fontSize: '0.6rem' }} />}
                    </Box>
                )}
            </Box>
            <Collapse in={expanded}>
                <Box
                    sx={{
                        mt: 0.5,
                        p: 1,
                        bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.2)' : 'rgba(0,0,0,0.04)',
                        borderRadius: 1,
                        fontFamily: 'monospace',
                        fontSize: '0.65rem',
                        maxHeight: 250,
                        overflow: 'auto'
                    }}
                >
                    {added.map(key => (
                        <Box key={key} sx={{ color: 'success.main', mb: 0.5 }}>
                            <strong>+ {key}:</strong> {JSON.stringify(after?.[key])}
                        </Box>
                    ))}
                    {changed.map(key => (
                        <Box key={key} sx={{ mb: 0.5 }}>
                            <Box sx={{ color: 'error.main', textDecoration: 'line-through', opacity: 0.7 }}>
                                - {key}: {JSON.stringify(before?.[key])}
                            </Box>
                            <Box sx={{ color: 'success.main' }}>
                                + {key}: {JSON.stringify(after?.[key])}
                            </Box>
                        </Box>
                    ))}
                    {removed.map(key => (
                        <Box key={key} sx={{ color: 'error.main', mb: 0.5 }}>
                            <strong>- {key}:</strong> {JSON.stringify(before?.[key])}
                        </Box>
                    ))}
                    {unchanged.length > 0 && (
                        <Box sx={{ color: 'text.secondary', mt: 1, pt: 1, borderTop: 1, borderColor: 'divider' }}>
                            <Typography variant='caption'>Unchanged: {unchanged.join(', ')}</Typography>
                        </Box>
                    )}
                </Box>
            </Collapse>
        </Box>
    )
}

// =============================================================================
// Execution State Overview Component
// =============================================================================

const ExecutionStateOverview = ({ execution, previousExecution }: { execution: ExecutionTrace; previousExecution?: ExecutionTrace }) => {
    const [showDetails, setShowDetails] = useState(false)

    // Calculate final state from steps (accumulated stateAfter)
    const calculateFinalState = (exec: ExecutionTrace) => {
        let state = { ...(exec.initialState || {}) }
        for (const step of exec.steps) {
            if (step.stateAfter) {
                state = { ...state, ...step.stateAfter }
            }
        }
        return state
    }

    const finalState = execution.finalState || calculateFinalState(execution)
    const prevFinalState = previousExecution ? (previousExecution.finalState || calculateFinalState(previousExecution)) : undefined

    return (
        <Box sx={{ mb: 2, p: 1.5, bgcolor: 'action.hover', borderRadius: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant='caption' fontWeight='bold'>
                    Execution State
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Chip
                        label={execution.status}
                        size='small'
                        sx={{ bgcolor: `${STATUS_COLORS[execution.status]}22`, height: 20 }}
                    />
                    <Chip
                        label={formatDuration(execution.totalDurationMs)}
                        size='small'
                        variant='outlined'
                        sx={{ height: 20 }}
                    />
                </Box>
            </Box>

            <PerformanceTimeline steps={execution.steps} totalDuration={execution.totalDurationMs} />

            <Box sx={{ display: 'flex', gap: 1, mb: 1, flexWrap: 'wrap' }}>
                <Chip label={`${execution.steps.length} steps`} size='small' variant='outlined' sx={{ height: 20, fontSize: '0.7rem' }} />
                {execution.isResume && <Chip label='Resume' size='small' color='info' sx={{ height: 20, fontSize: '0.7rem' }} />}
            </Box>

            <Button size='small' onClick={() => setShowDetails(!showDetails)} sx={{ p: 0, minWidth: 0 }}>
                <Typography variant='caption'>
                    {showDetails ? 'Hide' : 'Show'} State Details
                </Typography>
                {showDetails ? <ExpandLessIcon fontSize='small' /> : <ExpandMoreIcon fontSize='small' />}
            </Button>

            <Collapse in={showDetails}>
                <Box sx={{ mt: 1 }}>
                    <JsonViewer data={execution.initialState} title='Initial State' />
                    <JsonViewer data={finalState} title='Final State' defaultExpanded />
                    {prevFinalState && (
                        <StateDiff
                            before={prevFinalState}
                            after={finalState}
                            title='Changes from Previous Execution'
                        />
                    )}
                </Box>
            </Collapse>
        </Box>
    )
}

// =============================================================================
// Main Dialog Component
// =============================================================================

const ViewTracesDialog = ({ show, dialogProps, onCancel }) => {
    const portalElement = document.getElementById('portal')
    const dispatch = useDispatch()
    const theme = useTheme()
    const customization = useSelector((state: any) => state.customization)

    // State
    const [nodes, setNodes, onNodesChange] = useNodesState([])
    const [edges, setEdges, onEdgesChange] = useEdgesState([])
    const [selectedSessionId, setSelectedSessionId] = useState<string>('')
    const [selectedExecutionIndex, setSelectedExecutionIndex] = useState<number>(0)
    const [selectedStepIndex, setSelectedStepIndex] = useState<number | null>(null)

    // API hooks
    const getTracesApi = useApi(chatflowsApi.getChatflowTraces)
    const getSessionApi = useApi(chatflowsApi.getSessionTraces)
    const getFlattenedApi = useApi(chatflowsApi.getFlattenedChatflow)
    const clearSessionApi = useApi(chatflowsApi.clearSessionTraces)

    // Fetch traces when dialog opens
    useEffect(() => {
        if (show && dialogProps?.chatflow?.id) {
            getTracesApi.request(dialogProps.chatflow.id)
            getFlattenedApi.request(dialogProps.chatflow.id)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [show, dialogProps?.chatflow?.id])

    // Handle dialog visibility
    useEffect(() => {
        if (show) dispatch({ type: SHOW_CANVAS_DIALOG })
        else dispatch({ type: HIDE_CANVAS_DIALOG })
        return () => dispatch({ type: HIDE_CANVAS_DIALOG })
    }, [show, dispatch])

    // Auto-select first session when traces load
    useEffect(() => {
        const sessions: SessionSummary[] = getTracesApi.data?.sessions || []
        if (sessions.length > 0 && !selectedSessionId) {
            setSelectedSessionId(sessions[0].sessionId)
        }
    }, [getTracesApi.data, selectedSessionId])

    // Fetch session traces when session changes
    useEffect(() => {
        if (selectedSessionId && dialogProps?.chatflow?.id) {
            getSessionApi.request(dialogProps.chatflow.id, selectedSessionId)
            setSelectedExecutionIndex(0)
            setSelectedStepIndex(null)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedSessionId, dialogProps?.chatflow?.id])

    // Current data
    const sessions: SessionSummary[] = getTracesApi.data?.sessions || []
    const sessionData: SessionTraces | null = getSessionApi.data
    const executions: ExecutionTrace[] = sessionData?.executions || []
    const currentExecution: ExecutionTrace | null = executions[selectedExecutionIndex] || null
    const currentStep: TraceStep | null = selectedStepIndex !== null ? currentExecution?.steps[selectedStepIndex] || null : null
    const flattenedData: FlattenedResponse | null = getFlattenedApi.data

    // Build node ID to step mapping for highlighting and data lookup
    const executedNodeIds = useMemo(() => {
        if (!currentExecution) return new Set<string>()
        return new Set(currentExecution.steps.map((s) => s.nodeId))
    }, [currentExecution])

    // Map nodeId to TraceStep for quick lookup
    const nodeToStepMap = useMemo(() => {
        if (!currentExecution) return new Map<string, TraceStep>()
        const map = new Map<string, TraceStep>()
        for (const step of currentExecution.steps) {
            map.set(step.nodeId, step)
        }
        return map
    }, [currentExecution])

    // Handle node click in graph - select the corresponding step
    const handleNodeClick = useCallback((nodeId: string) => {
        if (!currentExecution) return
        const stepIndex = currentExecution.steps.findIndex(s => s.nodeId === nodeId)
        if (stepIndex !== -1) {
            setSelectedStepIndex(stepIndex)
        }
    }, [currentExecution])

    // Transform nodes for React Flow
    useEffect(() => {
        if (!flattenedData?.flattenedFlowData?.nodes) return

        // Get layout with nodes AND groups from Dagre compound graph
        const { nodes: layoutedNodes, groups } = getLayoutedElements(
            flattenedData.flattenedFlowData.nodes,
            flattenedData.flattenedFlowData.edges
        )

        // Build a map of executeFlowNodeId -> subgraphFlowName from metadata
        const subgraphNames: Map<string, string> = new Map()
        for (const meta of flattenedData.subgraphMetadata || []) {
            subgraphNames.set(meta.executeFlowNodeId, meta.subgraphFlowName)
        }

        // Create group nodes from Dagre's calculated group bounds
        const groupNodes = Array.from(groups.entries()).map(([groupKey, bounds]) => {
            // Get human-readable name for the group
            const parts = groupKey.split('$')
            const lastPart = parts[parts.length - 1]
            const groupName = subgraphNames.get(lastPart) || lastPart

            return {
                id: `group_${groupKey}`,
                type: 'subgraphGroup',
                position: { x: bounds.x, y: bounds.y },
                data: {
                    label: groupName,
                    depth: bounds.depth,
                    width: bounds.width,
                    height: bounds.height
                },
                zIndex: -bounds.depth, // Lower depth = further back
                selectable: false,
                draggable: false
            }
        })

        // Transform content nodes
        const transformedNodes = layoutedNodes.map((node) => {
            const isExecuted = executedNodeIds.has(node.id)
            const isSelected = currentStep?.nodeId === node.id
            const traceStep = nodeToStepMap.get(node.id)

            return {
                id: node.id,
                type: 'tracesNode',
                position: node.position,
                zIndex: 1, // Above group nodes
                data: {
                    ...node.data,
                    nodeId: node.id,
                    isHighlighted: isSelected ? true : isExecuted ? undefined : false,
                    // Pass trace data for nodes that were executed
                    hasTraceData: isExecuted,
                    traceStatus: traceStep?.status,
                    onNodeClick: handleNodeClick
                }
            }
        })

        // Combine: group nodes first (behind), then content nodes
        const allNodes = [...groupNodes, ...transformedNodes]

        const transformedEdges = flattenedData.flattenedFlowData.edges.map((edge) => {
            const sourceDepth = parseNodeId(edge.source).depth
            const colorIndex = Math.min(sourceDepth, DEPTH_COLORS.length - 1)

            return {
                id: edge.id,
                source: edge.source,
                target: edge.target,
                type: 'smoothstep',
                style: {
                    stroke: DEPTH_COLORS[colorIndex].border,
                    strokeWidth: 2,
                    opacity: executedNodeIds.has(edge.source) || executedNodeIds.has(edge.target) ? 1 : 0.3
                },
                zIndex: 0 // Between groups and nodes
            }
        })

        setNodes(allNodes)
        setEdges(transformedEdges)
    }, [flattenedData, executedNodeIds, currentStep, nodeToStepMap, handleNodeClick, setNodes, setEdges])

    // Handle refresh
    const handleRefresh = () => {
        if (dialogProps?.chatflow?.id) {
            getTracesApi.request(dialogProps.chatflow.id)
            if (selectedSessionId) {
                getSessionApi.request(dialogProps.chatflow.id, selectedSessionId)
            }
        }
    }

    // Handle clear session traces
    const handleClearSession = async () => {
        if (dialogProps?.chatflow?.id && selectedSessionId) {
            await clearSessionApi.request(dialogProps.chatflow.id, selectedSessionId)
            getTracesApi.request(dialogProps.chatflow.id)
            setSelectedSessionId('')
        }
    }

    const isLoading = getTracesApi.loading || getSessionApi.loading || getFlattenedApi.loading
    const hasError = getTracesApi.error || getSessionApi.error || getFlattenedApi.error
    const isServiceUnavailable = getTracesApi.error?.response?.status === 503

    const component = show ? (
        <Dialog
            onClose={onCancel}
            open={show}
            fullWidth
            maxWidth='xl'
            PaperProps={{ sx: { height: '90vh' } }}
            aria-labelledby='view-traces-dialog-title'
        >
            <DialogTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                <TimelineIcon />
                <span>Execution Traces - {dialogProps?.chatflow?.name}</span>
                <Box sx={{ ml: 'auto', display: 'flex', gap: 1, alignItems: 'center' }}>
                    {sessions.length > 0 && (
                        <FormControl size='small' sx={{ minWidth: 200 }}>
                            <InputLabel>Session</InputLabel>
                            <Select
                                value={selectedSessionId}
                                label='Session'
                                onChange={(e) => setSelectedSessionId(e.target.value)}
                            >
                                {sessions.map((s) => (
                                    <MenuItem key={s.sessionId} value={s.sessionId}>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            {getStatusIcon(s.lastStatus)}
                                            <Typography variant='body2' sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                                                {s.sessionId.substring(0, 8)}...
                                            </Typography>
                                            <Chip label={s.executionCount} size='small' />
                                        </Box>
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    )}
                    <Tooltip title='Refresh'>
                        <IconButton onClick={handleRefresh} size='small'>
                            <RefreshIcon />
                        </IconButton>
                    </Tooltip>
                    {selectedSessionId && (
                        <Tooltip title='Clear session traces'>
                            <IconButton onClick={handleClearSession} size='small' color='error'>
                                <DeleteIcon />
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>
            </DialogTitle>

            <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'row' }}>
                {isLoading && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', width: '100%' }}>
                        <CircularProgress />
                    </Box>
                )}

                {isServiceUnavailable && (
                    <Alert severity='warning' sx={{ m: 2, width: '100%' }}>
                        Observability is not enabled. Set <code>LANGGRAPH_OBSERVABILITY=true</code> to enable trace collection.
                    </Alert>
                )}

                {hasError && !isServiceUnavailable && (
                    <Alert severity='error' sx={{ m: 2 }}>
                        Error loading traces: {getTracesApi.error?.message || getSessionApi.error?.message || 'Unknown error'}
                    </Alert>
                )}

                {!isLoading && !hasError && sessions.length === 0 && (
                    <Alert severity='info' sx={{ m: 2, width: '100%' }}>
                        No traces available. Execute the workflow to start collecting traces.
                    </Alert>
                )}

                {!isLoading && !hasError && sessions.length > 0 && (
                    <>
                        {/* Left Panel - Executions & Steps */}
                        <Box
                            sx={{
                                width: 280,
                                borderRight: 1,
                                borderColor: 'divider',
                                display: 'flex',
                                flexDirection: 'column',
                                overflow: 'hidden'
                            }}
                        >
                            {/* Executions */}
                            <Box sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}>
                                <Typography variant='caption' fontWeight='bold'>
                                    Executions ({executions.length})
                                </Typography>
                            </Box>
                            <List dense sx={{ maxHeight: 200, overflow: 'auto', py: 0 }}>
                                {executions.map((exec, idx) => (
                                    <ListItem key={exec.executionId} disablePadding>
                                        <ListItemButton
                                            selected={idx === selectedExecutionIndex}
                                            onClick={() => {
                                                setSelectedExecutionIndex(idx)
                                                setSelectedStepIndex(null)
                                            }}
                                        >
                                            <ListItemIcon sx={{ minWidth: 32 }}>{getStatusIcon(exec.status)}</ListItemIcon>
                                            <ListItemText
                                                primary={
                                                    <Typography variant='body2' noWrap>
                                                        {exec.isResume ? '↩ Resume' : 'Initial'} - {formatTimestamp(exec.startedAt)}
                                                    </Typography>
                                                }
                                                secondary={
                                                    <Typography variant='caption' color='text.secondary'>
                                                        {exec.steps.length} steps · {formatDuration(exec.totalDurationMs)}
                                                    </Typography>
                                                }
                                            />
                                        </ListItemButton>
                                    </ListItem>
                                ))}
                            </List>

                            <Divider />

                            {/* Steps */}
                            <Box sx={{ p: 1, borderBottom: 1, borderColor: 'divider' }}>
                                <Typography variant='caption' fontWeight='bold'>
                                    Steps ({currentExecution?.steps.length || 0})
                                </Typography>
                            </Box>
                            <List dense sx={{ flex: 1, overflow: 'auto', py: 0 }}>
                                {currentExecution?.steps.map((step, idx) => (
                                    <ListItem key={step.stepId} disablePadding>
                                        <ListItemButton
                                            selected={idx === selectedStepIndex}
                                            onClick={() => setSelectedStepIndex(idx)}
                                        >
                                            <ListItemIcon sx={{ minWidth: 32 }}>{getStatusIcon(step.status)}</ListItemIcon>
                                            <ListItemText
                                                primary={
                                                    <Typography variant='body2' noWrap title={step.nodeId}>
                                                        {step.nodeLabel}
                                                    </Typography>
                                                }
                                                secondary={
                                                    <Typography variant='caption' color='text.secondary'>
                                                        {formatDuration(getStepDuration(step))}
                                                        {step.subgraph?.isSubgraphNode && (
                                                            <Chip
                                                                label={`D${step.subgraph.subgraphDepth}`}
                                                                size='small'
                                                                sx={{ ml: 0.5, height: 14, fontSize: '0.6rem' }}
                                                            />
                                                        )}
                                                    </Typography>
                                                }
                                            />
                                        </ListItemButton>
                                    </ListItem>
                                ))}
                            </List>
                        </Box>

                        {/* Center - Graph */}
                        <Box sx={{ flex: 1, position: 'relative' }}>
                            <ReactFlow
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

                            {/* User Input overlay */}
                            {currentExecution?.userInput && (
                                <Paper
                                    sx={{
                                        position: 'absolute',
                                        top: 16,
                                        left: 16,
                                        p: 1.5,
                                        maxWidth: 300,
                                        zIndex: 10
                                    }}
                                    elevation={2}
                                >
                                    <Typography variant='caption' fontWeight='bold' display='block'>
                                        User Input
                                    </Typography>
                                    <Typography
                                        variant='body2'
                                        sx={{
                                            maxHeight: 60,
                                            overflow: 'auto',
                                            whiteSpace: 'pre-wrap',
                                            wordBreak: 'break-word'
                                        }}
                                    >
                                        {currentExecution.userInput}
                                    </Typography>
                                </Paper>
                            )}
                        </Box>

                        {/* Right Panel - Details */}
                        <Box
                            sx={{
                                width: 360,
                                borderLeft: 1,
                                borderColor: 'divider',
                                overflow: 'auto',
                                p: 1.5
                            }}
                        >
                            {/* Execution State Overview */}
                            {currentExecution && (
                                <ExecutionStateOverview
                                    execution={currentExecution}
                                    previousExecution={executions[selectedExecutionIndex - 1]}
                                />
                            )}

                            <Divider sx={{ my: 1.5 }} />

                            {/* Step Details - Using NodeObserver component */}
                            <Typography variant='caption' fontWeight='bold' display='block' mb={1}>
                                Node Details
                            </Typography>
                            <NodeObserver
                                data={currentStep ? {
                                    nodeId: currentStep.nodeId,
                                    nodeLabel: currentStep.nodeLabel,
                                    nodeType: currentStep.nodeType,
                                    status: currentStep.status,
                                    startedAt: currentStep.startedAt,
                                    completedAt: currentStep.completedAt,
                                    durationMs: currentStep.durationMs,
                                    input: currentStep.input,
                                    output: currentStep.output,
                                    stateBefore: currentStep.stateBefore,
                                    stateAfter: currentStep.stateAfter,
                                    error: currentStep.error,
                                    subgraph: currentStep.subgraph,
                                    metadata: currentStep.metadata
                                } : null}
                                onClose={() => setSelectedStepIndex(null)}
                                variant='panel'
                                showHeader={true}
                            />
                        </Box>
                    </>
                )}
            </DialogContent>

            <DialogActions>
                <Button onClick={onCancel}>Close</Button>
            </DialogActions>
        </Dialog>
    ) : null

    return createPortal(component, portalElement!)
}

ViewTracesDialog.propTypes = {
    show: PropTypes.bool,
    dialogProps: PropTypes.object,
    onCancel: PropTypes.func
}

export default ViewTracesDialog
