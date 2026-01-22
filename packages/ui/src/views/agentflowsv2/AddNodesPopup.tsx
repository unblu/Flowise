import { useState, useEffect, memo, useRef, useMemo } from 'react'
import { useDispatch } from 'react-redux'
import PropTypes from 'prop-types'

// material-ui
import {
    Accordion,
    AccordionSummary,
    AccordionDetails,
    Box,
    InputAdornment,
    OutlinedInput,
    Paper,
    Popper,
    Typography,
    ClickAwayListener
} from '@mui/material'

// third-party
import PerfectScrollbar from 'react-perfect-scrollbar'

// project imports
import Transitions from '@/ui-component/extended/Transitions'

// icons
import { IconSearch, IconChevronDown } from '@tabler/icons-react'

// const
import { AGENTFLOW_ICONS } from '@/store/constant'
import { SET_COMPONENT_NODES } from '@/store/actions'

// ==============================|| ADD NODES POPUP V2 ||============================== //

interface NodeData {
    name: string
    label: string
    description: string
    category: string
    categories?: string[]
    hidden?: boolean
    color?: string
    icon?: string
    [key: string]: unknown
}

interface AddNodesPopupProps {
    nodesData: NodeData[]
    node?: object
    anchorEl: HTMLElement | null
    open: boolean
    onClose: () => void
}

// Allowed categories for agentflowv2
const ALLOWED_CATEGORIES = [
    'Start nodes',
    'Flow Control',
    'Spark Tools',
    'Chat Messages',
    'Dialog Messages',
    'Agent Flows' // For remaining core nodes (Agent, LLM, Tool, Condition, etc.)
]

const AddNodesPopup = ({ nodesData, node, anchorEl, open, onClose }: AddNodesPopupProps) => {
    const dispatch = useDispatch()

    const [searchValue, setSearchValue] = useState('')
    const [groupedNodes, setGroupedNodes] = useState<Record<string, NodeData[]>>({})
    const [categoryExpanded, setCategoryExpanded] = useState<Record<string, boolean>>({})
    const ps = useRef<HTMLElement | null>(null)

    const scrollTop = () => {
        const curr = ps.current
        if (curr) {
            curr.scrollTop = 0
        }
    }

    const filterNodes = (nodes: NodeData[]) => {
        // Filter out hidden nodes and show only nodes in allowed categories
        return nodes.filter((nd) => {
            // Skip hidden nodes
            if (nd.hidden) return false
            // Check if node belongs to any allowed category (use categories array if available, fallback to category)
            const nodeCategories = nd.categories || [nd.category]
            return nodeCategories.some((cat) => ALLOWED_CATEGORIES.includes(cat))
        })
    }

    const groupByCategory = (nodes: NodeData[], isSearch = false) => {
        const filtered = filterNodes(nodes)
        // Group nodes by all their categories (supports multi-category nodes)
        const grouped = filtered.reduce((acc, node) => {
            // Use categories array if available, otherwise fallback to single category
            const nodeCategories = node.categories || [node.category]
            // Only add to allowed categories
            nodeCategories.forEach((category) => {
                if (ALLOWED_CATEGORIES.includes(category)) {
                    if (!acc[category]) {
                        acc[category] = []
                    }
                    // Avoid duplicates if node has multiple categories
                    if (!acc[category].some((n) => n.name === node.name)) {
                        acc[category].push(node)
                    }
                }
            })
            return acc
        }, {} as Record<string, NodeData[]>)

        setGroupedNodes(grouped)

        // Expand all categories when searching, otherwise keep first category expanded
        // Sort categories in the order they appear in ALLOWED_CATEGORIES
        const expanded: Record<string, boolean> = {}
        const categories = Object.keys(grouped).sort(
            (a, b) => ALLOWED_CATEGORIES.indexOf(a) - ALLOWED_CATEGORIES.indexOf(b)
        )
        categories.forEach((cat, index) => {
            expanded[cat] = isSearch ? true : index === 0
        })
        setCategoryExpanded(expanded)
    }

    const getSearchedNodes = (value: string) => {
        const agentFlowNodes = filterNodes(nodesData || [])
        if (!value) return agentFlowNodes

        return agentFlowNodes.filter((nd) => {
            const passesName = nd.name.toLowerCase().includes(value.toLowerCase())
            const passesLabel = nd.label.toLowerCase().includes(value.toLowerCase())
            const passesDescription = nd.description?.toLowerCase().includes(value.toLowerCase())
            return passesName || passesLabel || passesDescription
        })
    }

    const handleSearch = (value: string) => {
        setSearchValue(value)
        const results = getSearchedNodes(value)
        groupByCategory(results, !!value)
        scrollTop()
    }

    const handleAccordionChange = (category: string) => (_event: React.SyntheticEvent, isExpanded: boolean) => {
        setCategoryExpanded((prev) => ({
            ...prev,
            [category]: isExpanded
        }))
    }

    const onDragStart = (event: React.DragEvent, node: NodeData) => {
        event.dataTransfer.setData('application/reactflow', JSON.stringify(node))
        event.dataTransfer.effectAllowed = 'move'
    }

    const renderIcon = (node: NodeData) => {
        const foundIcon = AGENTFLOW_ICONS.find((icon) => icon.name === node.name)
        if (!foundIcon) return null
        return <foundIcon.icon size={20} color='#26337c' />
    }

    // Track previous node ID to detect when a NEW node is dropped
    const prevNodeIdRef = useRef<string | null>(null)
    const currentNodeId = (node as { id?: string })?.id ?? null

    // Close popup when a NEW node is dropped (not just when node exists)
    useEffect(() => {
        if (currentNodeId && currentNodeId !== prevNodeIdRef.current) {
            onClose()
        }
        prevNodeIdRef.current = currentNodeId
    }, [currentNodeId, onClose])

    // Initialize grouped nodes when nodesData changes
    useEffect(() => {
        if (nodesData) {
            groupByCategory(nodesData)
            dispatch({ type: SET_COMPONENT_NODES, componentNodes: nodesData })
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [nodesData, dispatch])

    // Reset search when popup closes
    useEffect(() => {
        if (!open) {
            setSearchValue('')
            if (nodesData) {
                groupByCategory(nodesData)
            }
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, nodesData])

    return (
        <Popper
            placement='bottom-start'
            open={open}
            anchorEl={anchorEl}
            role={undefined}
            transition
            disablePortal={false}
            popperOptions={{
                modifiers: [
                    {
                        name: 'offset',
                        options: {
                            offset: [0, 8]
                        }
                    }
                ]
            }}
            sx={{ zIndex: 1300 }}
        >
            {({ TransitionProps }) => (
                <Transitions in={open} {...TransitionProps}>
                    <Paper
                        elevation={0}
                        sx={{
                            borderRadius: '4px',
                            overflow: 'hidden',
                            minWidth: 280,
                            maxWidth: 320,
                            backgroundColor: '#ffffff',
                            boxShadow: '0px 8px 16px -4px rgba(54,56,62,0.25), 0px 2px 6px -2px rgba(54,56,62,0.25), 0px 0px 1px rgba(54,56,62,0.25)'
                        }}
                    >
                        <ClickAwayListener
                            onClickAway={onClose}
                            mouseEvent={open ? 'onClick' : false}
                            touchEvent={open ? 'onTouchEnd' : false}
                        >
                            <Box>
                                {/* Header with Search */}
                                <Box sx={{ p: '16px', pb: '16px' }}>
                                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                        <Typography
                                            sx={{
                                                fontFamily: '"Rubik", sans-serif',
                                                fontWeight: 400,
                                                fontSize: '14px',
                                                lineHeight: '20px',
                                                color: '#5c5f6a'
                                            }}
                                        >
                                            Search nodes
                                        </Typography>
                                        <OutlinedInput
                                            autoFocus
                                            fullWidth
                                            size='small'
                                            value={searchValue}
                                            onChange={(e) => handleSearch(e.target.value)}
                                            placeholder=''
                                            endAdornment={
                                                <InputAdornment position='end'>
                                                    <IconSearch
                                                        stroke={1.5}
                                                        size={20}
                                                        color='#5c5f6a'
                                                    />
                                                </InputAdornment>
                                            }
                                            sx={{
                                                backgroundColor: '#ffffff',
                                                borderRadius: '4px',
                                                '& .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: '#c6c7cd'
                                                },
                                                '&:hover .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: '#26337c'
                                                },
                                                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                                    borderColor: '#26337c'
                                                },
                                                '& .MuiOutlinedInput-input': {
                                                    padding: '6px 8px'
                                                }
                                            }}
                                        />
                                    </Box>
                                </Box>

                                {/* Nodes List with Accordions */}
                                <PerfectScrollbar
                                    containerRef={(el) => {
                                        ps.current = el
                                    }}
                                    style={{
                                        maxHeight: 450,
                                        overflowX: 'hidden'
                                    }}
                                >
                                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                        {Object.keys(groupedNodes).sort((a, b) => ALLOWED_CATEGORIES.indexOf(a) - ALLOWED_CATEGORIES.indexOf(b)).map((category) => (
                                            <Accordion
                                                key={category}
                                                expanded={categoryExpanded[category] || false}
                                                onChange={handleAccordionChange(category)}
                                                disableGutters
                                                elevation={0}
                                                sx={{
                                                    '&:before': { display: 'none' },
                                                    backgroundColor: '#ffffff',
                                                    '&.Mui-expanded': {
                                                        margin: 0
                                                    }
                                                }}
                                            >
                                                <AccordionSummary
                                                    expandIcon={<IconChevronDown size={18} color='#5c5f6a' />}
                                                    sx={{
                                                        minHeight: 40,
                                                        padding: '0 16px',
                                                        borderBottom: '1px solid #dcdce0',
                                                        '&.Mui-expanded': {
                                                            minHeight: 40
                                                        },
                                                        '& .MuiAccordionSummary-content': {
                                                            margin: '8px 0',
                                                            '&.Mui-expanded': {
                                                                margin: '8px 0'
                                                            }
                                                        }
                                                    }}
                                                >
                                                    <Typography
                                                        sx={{
                                                            fontFamily: '"Rubik", sans-serif',
                                                            fontWeight: 500,
                                                            fontSize: '12px',
                                                            lineHeight: '16px',
                                                            color: '#26337c',
                                                            textTransform: 'uppercase',
                                                            letterSpacing: '0.5px'
                                                        }}
                                                    >
                                                        {category}
                                                    </Typography>
                                                </AccordionSummary>
                                                <AccordionDetails sx={{ padding: 0 }}>
                                                    {groupedNodes[category].map((nodeItem, index) => (
                                                        <Box
                                                            key={nodeItem.name}
                                                            onDragStart={(event) => onDragStart(event, nodeItem)}
                                                            draggable
                                                            sx={{
                                                                position: 'relative',
                                                                cursor: 'grab',
                                                                '&:active': {
                                                                    cursor: 'grabbing'
                                                                }
                                                            }}
                                                        >
                                                            <Box
                                                                sx={{
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                    gap: '10px',
                                                                    padding: '10px 16px',
                                                                    backgroundColor: '#ffffff',
                                                                    '&:hover': {
                                                                        backgroundColor: '#f5f5f7'
                                                                    }
                                                                }}
                                                            >
                                                                <Box
                                                                    sx={{
                                                                        display: 'flex',
                                                                        alignItems: 'flex-start',
                                                                        gap: '8px',
                                                                        width: '100%'
                                                                    }}
                                                                >
                                                                    {/* Icon */}
                                                                    <Box
                                                                        sx={{
                                                                            width: 20,
                                                                            height: 20,
                                                                            flexShrink: 0,
                                                                            display: 'flex',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'center'
                                                                        }}
                                                                    >
                                                                        {renderIcon(nodeItem)}
                                                                    </Box>
                                                                    {/* Text content */}
                                                                    <Box
                                                                        sx={{
                                                                            display: 'flex',
                                                                            flexDirection: 'column',
                                                                            gap: '4px',
                                                                            flex: 1,
                                                                            minWidth: 0
                                                                        }}
                                                                    >
                                                                        <Typography
                                                                            sx={{
                                                                                fontFamily: '"Rubik", sans-serif',
                                                                                fontWeight: 500,
                                                                                fontSize: '14px',
                                                                                lineHeight: '20px',
                                                                                color: '#26337c',
                                                                                overflow: 'hidden',
                                                                                textOverflow: 'ellipsis',
                                                                                whiteSpace: 'nowrap'
                                                                            }}
                                                                        >
                                                                            {nodeItem.label}
                                                                        </Typography>
                                                                        <Typography
                                                                            sx={{
                                                                                fontFamily: '"Rubik", sans-serif',
                                                                                fontWeight: 400,
                                                                                fontSize: '12px',
                                                                                lineHeight: '16px',
                                                                                color: '#5c5f6a'
                                                                            }}
                                                                        >
                                                                            {nodeItem.description}
                                                                        </Typography>
                                                                    </Box>
                                                                </Box>
                                                            </Box>
                                                            {/* Divider line */}
                                                            {index < groupedNodes[category].length - 1 && (
                                                                <Box
                                                                    sx={{
                                                                        position: 'absolute',
                                                                        bottom: 0,
                                                                        left: 16,
                                                                        right: 16,
                                                                        height: '1px',
                                                                        backgroundColor: '#dcdce0'
                                                                    }}
                                                                />
                                                            )}
                                                        </Box>
                                                    ))}
                                                </AccordionDetails>
                                            </Accordion>
                                        ))}
                                        {Object.keys(groupedNodes).length === 0 && (
                                            <Box sx={{ p: '16px', textAlign: 'center' }}>
                                                <Typography
                                                    sx={{
                                                        fontFamily: '"Rubik", sans-serif',
                                                        fontWeight: 400,
                                                        fontSize: '14px',
                                                        lineHeight: '20px',
                                                        color: '#5c5f6a'
                                                    }}
                                                >
                                                    No nodes found
                                                </Typography>
                                            </Box>
                                        )}
                                    </Box>
                                </PerfectScrollbar>
                            </Box>
                        </ClickAwayListener>
                    </Paper>
                </Transitions>
            )}
        </Popper>
    )
}

AddNodesPopup.propTypes = {
    nodesData: PropTypes.array,
    node: PropTypes.object,
    anchorEl: PropTypes.object,
    open: PropTypes.bool.isRequired,
    onClose: PropTypes.func.isRequired
}

export default memo(AddNodesPopup)
