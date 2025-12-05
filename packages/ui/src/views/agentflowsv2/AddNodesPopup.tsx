import { useState, useEffect, memo, useRef } from 'react'
import { useDispatch } from 'react-redux'
import PropTypes from 'prop-types'

// material-ui
import {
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
import { IconSearch } from '@tabler/icons-react'

// const
import { AGENTFLOW_ICONS } from '@/store/constant'
import { SET_COMPONENT_NODES } from '@/store/actions'

// ==============================|| ADD NODES POPUP V2 ||============================== //

interface NodeData {
    name: string
    label: string
    description: string
    category: string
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

const AddNodesPopup = ({ nodesData, node, anchorEl, open, onClose }: AddNodesPopupProps) => {
    const dispatch = useDispatch()

    const [searchValue, setSearchValue] = useState('')
    const [filteredNodes, setFilteredNodes] = useState<NodeData[]>([])
    const ps = useRef<HTMLElement | null>(null)

    const scrollTop = () => {
        const curr = ps.current
        if (curr) {
            curr.scrollTop = 0
        }
    }

    const filterNodes = (nodes: NodeData[]) => {
        // Only show Agent Flows category nodes for agentflowv2
        return nodes.filter((nd) => nd.category === 'Agent Flows')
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
        setFilteredNodes(results)
        scrollTop()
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

    // Close popup when a node is selected (dropped)
    useEffect(() => {
        if (node) onClose()
    }, [node, onClose])

    // Initialize filtered nodes when nodesData changes
    useEffect(() => {
        if (nodesData) {
            const agentFlowNodes = filterNodes(nodesData)
            setFilteredNodes(agentFlowNodes)
            dispatch({ type: SET_COMPONENT_NODES, componentNodes: nodesData })
        }
    }, [nodesData, dispatch])

    // Reset search when popup closes
    useEffect(() => {
        if (!open) {
            setSearchValue('')
            if (nodesData) {
                setFilteredNodes(filterNodes(nodesData))
            }
        }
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
                        <ClickAwayListener onClickAway={onClose}>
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

                                {/* Nodes List */}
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
                                        {filteredNodes.map((nodeItem, index) => (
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
                                                        borderBottomLeftRadius: index === filteredNodes.length - 1 ? '4px' : 0,
                                                        borderBottomRightRadius: index === filteredNodes.length - 1 ? '4px' : 0,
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
                                                {index < filteredNodes.length - 1 && (
                                                    <Box
                                                        sx={{
                                                            position: 'absolute',
                                                            bottom: 0,
                                                            left: 0,
                                                            right: 0,
                                                            height: '1px',
                                                            backgroundColor: '#dcdce0'
                                                        }}
                                                    />
                                                )}
                                            </Box>
                                        ))}
                                        {filteredNodes.length === 0 && (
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
