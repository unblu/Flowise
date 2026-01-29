/**
 * NodeObserver - Generic component for observing node execution data
 *
 * This component provides a reusable UI for displaying detailed information
 * about a node's execution, including:
 * - Status and timing information
 * - Input/Output data
 * - State changes (before/after diff)
 * - Error information
 * - Subgraph metadata
 *
 * Usage:
 * <NodeObserver
 *   data={traceStepOrExecutionData}
 *   onClose={() => setSelected(null)}
 *   variant="panel" // or "dialog" or "tooltip"
 * />
 */

import { useState } from 'react'
import {
    Box,
    Typography,
    Chip,
    Alert,
    Collapse,
    IconButton,
    Tooltip,
    Paper,
    Tabs,
    Tab
} from '@mui/material'
import { useTheme, styled } from '@mui/material/styles'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import ErrorIcon from '@mui/icons-material/Error'
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty'
import PlayCircleIcon from '@mui/icons-material/PlayCircle'
import PauseCircleIcon from '@mui/icons-material/PauseCircle'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import CloseIcon from '@mui/icons-material/Close'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import CodeIcon from '@mui/icons-material/Code'
import CompareArrowsIcon from '@mui/icons-material/CompareArrows'

// =============================================================================
// Types
// =============================================================================

export interface NodeObserverData {
    nodeId: string
    nodeLabel?: string
    nodeType?: string
    status?: string
    startedAt?: string
    completedAt?: string
    durationMs?: number
    input?: Record<string, any>
    output?: Record<string, any>
    stateBefore?: Record<string, any>
    stateAfter?: Record<string, any>
    error?: string
    subgraph?: {
        isSubgraphNode?: boolean
        parentExecuteFlowNodeId?: string
        subgraphFlowId?: string
        subgraphDepth?: number
    }
    // Additional metadata that can be passed
    metadata?: Record<string, any>
}

export interface NodeObserverProps {
    data: NodeObserverData | null
    onClose?: () => void
    variant?: 'panel' | 'dialog' | 'compact'
    title?: string
    showHeader?: boolean
    maxHeight?: number | string
}

// =============================================================================
// Constants
// =============================================================================

const STATUS_COLORS: Record<string, string> = {
    FINISHED: '#4caf50',
    ERROR: '#f44336',
    RUNNING: '#2196f3',
    STOPPED: '#ff9800',
    INTERRUPTED: '#9c27b0'
}

const DEPTH_COLORS = [
    { border: '#1976d2', bg: 'rgba(25, 118, 210, 0.08)' },
    { border: '#9c27b0', bg: 'rgba(156, 39, 176, 0.08)' },
    { border: '#ff9800', bg: 'rgba(255, 152, 0, 0.08)' },
    { border: '#4caf50', bg: 'rgba(76, 175, 80, 0.08)' },
    { border: '#f44336', bg: 'rgba(244, 67, 54, 0.08)' }
]

// =============================================================================
// Utility Functions
// =============================================================================

const formatDuration = (ms?: number): string => {
    if (ms === undefined || ms === null) return '-'
    if (ms < 1000) return `${ms}ms`
    return `${(ms / 1000).toFixed(2)}s`
}

const formatTimestamp = (iso?: string): string => {
    if (!iso) return '-'
    return new Date(iso).toLocaleTimeString()
}

const getStatusIcon = (status?: string) => {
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
// Sub-Components
// =============================================================================

/**
 * Collapsible JSON viewer with copy functionality
 */
export const JsonSection = ({
    data,
    title,
    defaultExpanded = false,
    maxHeight = 200
}: {
    data: any
    title: string
    defaultExpanded?: boolean
    maxHeight?: number
}) => {
    const [expanded, setExpanded] = useState(defaultExpanded)
    const theme = useTheme()

    if (!data || (typeof data === 'object' && Object.keys(data).length === 0)) return null

    const jsonString = JSON.stringify(data, null, 2)

    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation()
        navigator.clipboard.writeText(jsonString)
    }

    return (
        <Box sx={{ mb: 1.5 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    '&:hover': { opacity: 0.8 }
                }}
                onClick={() => setExpanded(!expanded)}
            >
                {expanded ? <ExpandLessIcon fontSize='small' /> : <ExpandMoreIcon fontSize='small' />}
                <CodeIcon fontSize='small' sx={{ ml: 0.5, mr: 0.5, opacity: 0.6 }} />
                <Typography variant='caption' fontWeight='bold' sx={{ flex: 1 }}>
                    {title}
                </Typography>
                <Tooltip title='Copy JSON'>
                    <IconButton size='small' onClick={handleCopy} sx={{ opacity: 0.6 }}>
                        <ContentCopyIcon sx={{ fontSize: '0.8rem' }} />
                    </IconButton>
                </Tooltip>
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
                        maxHeight,
                        overflow: 'auto',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        border: `1px solid ${theme.palette.divider}`
                    }}
                >
                    {jsonString}
                </Box>
            </Collapse>
        </Box>
    )
}

/**
 * State diff viewer showing added, changed, and removed keys
 */
export const StateDiffSection = ({
    before,
    after,
    title = 'State Changes'
}: {
    before?: Record<string, any>
    after?: Record<string, any>
    title?: string
}) => {
    const [expanded, setExpanded] = useState(false)
    const theme = useTheme()

    if (!before && !after) return null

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

    if (!hasChanges && !expanded) {
        return (
            <Box sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CompareArrowsIcon fontSize='small' sx={{ opacity: 0.6 }} />
                <Typography variant='caption' color='text.secondary'>
                    No state changes
                </Typography>
            </Box>
        )
    }

    return (
        <Box sx={{ mb: 1.5 }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    gap: 0.5,
                    '&:hover': { opacity: 0.8 }
                }}
                onClick={() => setExpanded(!expanded)}
            >
                {expanded ? <ExpandLessIcon fontSize='small' /> : <ExpandMoreIcon fontSize='small' />}
                <CompareArrowsIcon fontSize='small' sx={{ opacity: 0.6 }} />
                <Typography variant='caption' fontWeight='bold'>
                    {title}
                </Typography>
                {hasChanges && (
                    <Box sx={{ display: 'flex', gap: 0.5, ml: 1 }}>
                        {added.length > 0 && (
                            <Chip label={`+${added.length}`} size='small' color='success'
                                  sx={{ height: 16, fontSize: '0.6rem' }} />
                        )}
                        {changed.length > 0 && (
                            <Chip label={`~${changed.length}`} size='small' color='warning'
                                  sx={{ height: 16, fontSize: '0.6rem' }} />
                        )}
                        {removed.length > 0 && (
                            <Chip label={`-${removed.length}`} size='small' color='error'
                                  sx={{ height: 16, fontSize: '0.6rem' }} />
                        )}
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
                        overflow: 'auto',
                        border: `1px solid ${theme.palette.divider}`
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

/**
 * Timing information display
 */
export const TimingSection = ({ data }: { data: NodeObserverData }) => {
    const theme = useTheme()

    // Check for more accurate timing from metadata (e.g., timeMetadata.delta for LLM nodes)
    const actualDuration = data.metadata?.timeMetadata?.delta ?? data.durationMs

    return (
        <Box sx={{
            display: 'flex',
            gap: 1,
            mb: 1.5,
            flexWrap: 'wrap',
            alignItems: 'center'
        }}>
            <AccessTimeIcon fontSize='small' sx={{ opacity: 0.6 }} />
            {actualDuration !== undefined && (
                <Tooltip title={data.metadata?.timeMetadata?.delta ? 'Node-reported duration' : 'Stream timing'}>
                    <Chip
                        label={formatDuration(actualDuration)}
                        size='small'
                        variant='outlined'
                        sx={{ height: 22 }}
                        color={data.metadata?.timeMetadata?.delta ? 'primary' : 'default'}
                    />
                </Tooltip>
            )}
            {data.startedAt && (
                <Tooltip title='Started at'>
                    <Typography variant='caption' color='text.secondary'>
                        {formatTimestamp(data.startedAt)}
                    </Typography>
                </Tooltip>
            )}
            {data.completedAt && (
                <>
                    <Typography variant='caption' color='text.secondary'>→</Typography>
                    <Tooltip title='Completed at'>
                        <Typography variant='caption' color='text.secondary'>
                            {formatTimestamp(data.completedAt)}
                        </Typography>
                    </Tooltip>
                </>
            )}
        </Box>
    )
}

/**
 * Metadata section for displaying node-specific metadata
 * Shows known fields (like usageMetadata, calledTools) in a user-friendly format
 */
export const MetadataSection = ({ metadata }: { metadata?: Record<string, any> }) => {
    const theme = useTheme()

    if (!metadata || Object.keys(metadata).length === 0) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant='body2' color='text.secondary' sx={{ fontStyle: 'italic' }}>
                    No metadata available
                </Typography>
            </Box>
        )
    }

    // Extract known fields for special rendering
    const { timeMetadata, usageMetadata, model, calledTools, ...otherMetadata } = metadata

    return (
        <Box>
            {/* LLM Usage Metadata */}
            {usageMetadata && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant='caption' fontWeight='bold' sx={{ mb: 0.5, display: 'block' }}>
                        Token Usage
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {usageMetadata.input_tokens !== undefined && (
                            <Chip
                                label={`Input: ${usageMetadata.input_tokens.toLocaleString()}`}
                                size='small'
                                variant='outlined'
                                sx={{ height: 22, fontSize: '0.7rem' }}
                            />
                        )}
                        {usageMetadata.output_tokens !== undefined && (
                            <Chip
                                label={`Output: ${usageMetadata.output_tokens.toLocaleString()}`}
                                size='small'
                                variant='outlined'
                                sx={{ height: 22, fontSize: '0.7rem' }}
                            />
                        )}
                        {usageMetadata.total_tokens !== undefined && (
                            <Chip
                                label={`Total: ${usageMetadata.total_tokens.toLocaleString()}`}
                                size='small'
                                color='primary'
                                sx={{ height: 22, fontSize: '0.7rem' }}
                            />
                        )}
                    </Box>
                </Box>
            )}

            {/* Model */}
            {model && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant='caption' fontWeight='bold'>Model: </Typography>
                    <Chip label={model} size='small' sx={{ height: 20, fontSize: '0.65rem' }} />
                </Box>
            )}

            {/* Time Metadata */}
            {timeMetadata && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant='caption' fontWeight='bold' sx={{ mb: 0.5, display: 'block' }}>
                        Node Timing
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                        {timeMetadata.delta !== undefined && (
                            <Chip
                                label={`Duration: ${formatDuration(timeMetadata.delta)}`}
                                size='small'
                                color='primary'
                                sx={{ height: 22, fontSize: '0.7rem' }}
                            />
                        )}
                        {timeMetadata.start && (
                            <Typography variant='caption' color='text.secondary'>
                                {/* timeMetadata.start can be epoch ms (number) or ISO string */}
                                {typeof timeMetadata.start === 'number'
                                    ? new Date(timeMetadata.start).toLocaleTimeString()
                                    : formatTimestamp(timeMetadata.start)}
                            </Typography>
                        )}
                        {timeMetadata.end && (
                            <>
                                <Typography variant='caption' color='text.secondary'>→</Typography>
                                <Typography variant='caption' color='text.secondary'>
                                    {typeof timeMetadata.end === 'number'
                                        ? new Date(timeMetadata.end).toLocaleTimeString()
                                        : formatTimestamp(timeMetadata.end)}
                                </Typography>
                            </>
                        )}
                    </Box>
                </Box>
            )}

            {/* Called Tools */}
            {calledTools && calledTools.length > 0 && (
                <Box sx={{ mb: 2 }}>
                    <Typography variant='caption' fontWeight='bold' sx={{ mb: 0.5, display: 'block' }}>
                        Called Tools ({calledTools.length})
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                        {calledTools.map((tool: any, idx: number) => (
                            <Chip
                                key={idx}
                                label={typeof tool === 'string' ? tool : (tool.name || tool.toolName || `Tool ${idx + 1}`)}
                                size='small'
                                variant='outlined'
                                sx={{ height: 20, fontSize: '0.65rem' }}
                            />
                        ))}
                    </Box>
                </Box>
            )}

            {/* Other metadata as JSON */}
            {Object.keys(otherMetadata).length > 0 && (
                <JsonSection
                    data={otherMetadata}
                    title='Other Metadata'
                    defaultExpanded={false}
                />
            )}
        </Box>
    )
}

// =============================================================================
// Main Component
// =============================================================================

const NodeObserver = ({
    data,
    onClose,
    variant = 'panel',
    title,
    showHeader = true,
    maxHeight = 'auto'
}: NodeObserverProps) => {
    const theme = useTheme()
    const [activeTab, setActiveTab] = useState(0)

    if (!data) {
        return (
            <Box sx={{ p: 2, textAlign: 'center' }}>
                <Typography variant='body2' color='text.secondary' sx={{ fontStyle: 'italic' }}>
                    Select a node to view details
                </Typography>
            </Box>
        )
    }

    const depthColor = data.subgraph?.subgraphDepth
        ? DEPTH_COLORS[Math.min(data.subgraph.subgraphDepth, DEPTH_COLORS.length - 1)]
        : null

    const containerSx = variant === 'compact' ? { p: 1 } : { p: 1.5 }

    return (
        <Box sx={{ ...containerSx, maxHeight, overflow: 'auto' }}>
            {/* Header */}
            {showHeader && (
                <Box sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    mb: 1.5
                }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant='subtitle2' fontWeight='bold' noWrap>
                            {title || data.nodeLabel || data.nodeId}
                        </Typography>
                        <Typography
                            variant='caption'
                            color='text.secondary'
                            sx={{ fontFamily: 'monospace', display: 'block' }}
                            noWrap
                        >
                            {data.nodeId}
                        </Typography>
                    </Box>
                    {onClose && (
                        <IconButton size='small' onClick={onClose} sx={{ ml: 1 }}>
                            <CloseIcon fontSize='small' />
                        </IconButton>
                    )}
                </Box>
            )}

            {/* Status chips */}
            <Box sx={{ display: 'flex', gap: 0.5, mb: 1.5, flexWrap: 'wrap' }}>
                {data.status && (
                    <Chip
                        icon={getStatusIcon(data.status)}
                        label={data.status}
                        size='small'
                        sx={{
                            bgcolor: `${STATUS_COLORS[data.status] || '#666'}22`,
                            height: 24
                        }}
                    />
                )}
                {data.nodeType && (
                    <Chip
                        label={data.nodeType}
                        size='small'
                        variant='outlined'
                        sx={{ height: 24, fontSize: '0.7rem' }}
                    />
                )}
                {data.subgraph?.isSubgraphNode && (
                    <Chip
                        label={`Depth ${data.subgraph.subgraphDepth}`}
                        size='small'
                        sx={{
                            height: 24,
                            bgcolor: depthColor?.bg,
                            borderColor: depthColor?.border,
                            color: depthColor?.border
                        }}
                        variant='outlined'
                    />
                )}
            </Box>

            {/* Error */}
            {data.error && (
                <Alert severity='error' sx={{ mb: 1.5, fontSize: '0.75rem', py: 0.5 }}>
                    {data.error}
                </Alert>
            )}

            {/* Timing */}
            {(data.durationMs !== undefined || data.startedAt) && (
                <TimingSection data={data} />
            )}

            {/* Tabs for different data views */}
            {variant !== 'compact' && (
                <>
                    <Tabs
                        value={activeTab}
                        onChange={(_, v) => setActiveTab(v)}
                        variant='scrollable'
                        scrollButtons='auto'
                        sx={{
                            minHeight: 32,
                            mb: 1,
                            '& .MuiTab-root': {
                                minHeight: 32,
                                minWidth: 60,
                                py: 0.5,
                                px: 1.5,
                                fontSize: '0.7rem'
                            }
                        }}
                    >
                        <Tab label='Output' />
                        <Tab label='State' />
                        <Tab label='Input' />
                        <Tab label='Meta' />
                    </Tabs>

                    {activeTab === 0 && (
                        <JsonSection
                            data={data.output}
                            title='Node Output'
                            defaultExpanded
                        />
                    )}

                    {activeTab === 1 && (
                        <>
                            <StateDiffSection
                                before={data.stateBefore}
                                after={data.stateAfter}
                            />
                            <JsonSection
                                data={data.stateBefore}
                                title='State Before'
                            />
                            <JsonSection
                                data={data.stateAfter}
                                title='State After'
                            />
                        </>
                    )}

                    {activeTab === 2 && (
                        <JsonSection
                            data={data.input}
                            title='Node Input'
                            defaultExpanded
                        />
                    )}

                    {activeTab === 3 && (
                        <MetadataSection metadata={data.metadata} />
                    )}
                </>
            )}

            {/* Compact variant shows everything inline */}
            {variant === 'compact' && (
                <>
                    <JsonSection data={data.output} title='Output' defaultExpanded maxHeight={100} />
                    <StateDiffSection before={data.stateBefore} after={data.stateAfter} />
                </>
            )}

            {/* Subgraph info */}
            {data.subgraph?.isSubgraphNode && (
                <Box sx={{
                    mt: 1.5,
                    pt: 1,
                    borderTop: 1,
                    borderColor: 'divider',
                    fontSize: '0.7rem'
                }}>
                    <Typography variant='caption' color='text.secondary'>
                        Subgraph: {data.subgraph.subgraphFlowId}
                    </Typography>
                    {data.subgraph.parentExecuteFlowNodeId && (
                        <Typography variant='caption' color='text.secondary' display='block'>
                            Parent: {data.subgraph.parentExecuteFlowNodeId}
                        </Typography>
                    )}
                </Box>
            )}
        </Box>
    )
}

export default NodeObserver
