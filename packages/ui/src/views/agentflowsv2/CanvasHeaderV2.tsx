import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'

// material-ui
import { Box, Button, Stack, TextField, Typography, IconButton } from '@mui/material'

// icons
import { IconCheck, IconX, IconPencil } from '@tabler/icons-react'
import ViewIcon from '@/ui-component/icons/ViewIcon'

// project imports
import { SET_CHATFLOW } from '@/store/actions'

// API
import chatflowsApi from '@/api/chatflows'

// Hooks
import useApi from '@/hooks/useApi'

// ==============================|| CANVAS HEADER V2 ||============================== //

const CanvasHeaderV2 = ({ chatflow, onAddNodes, onPreview, addNodesButtonRef }) => {
    const dispatch = useDispatch()
    const flowNameRef = useRef()

    const [isEditingFlowName, setEditingFlowName] = useState(false)
    const [flowName, setFlowName] = useState('')

    const updateChatflowApi = useApi(chatflowsApi.updateChatflow)
    const canvas = useSelector((state) => state.canvas)

    const submitFlowName = () => {
        if (chatflow?.id && flowNameRef.current?.value) {
            const updateBody = {
                name: flowNameRef.current.value
            }
            updateChatflowApi.request(chatflow.id, updateBody)
        }
    }

    useEffect(() => {
        if (updateChatflowApi.data) {
            setFlowName(updateChatflowApi.data.name)
            dispatch({ type: SET_CHATFLOW, chatflow: updateChatflowApi.data })
        }
        setEditingFlowName(false)
    }, [updateChatflowApi.data, dispatch])

    useEffect(() => {
        if (chatflow) {
            setFlowName(chatflow.name)
        }
    }, [chatflow])

    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                alignSelf: 'stretch',
                background: '#FFFFFF',
                boxShadow: '0 -1px 0 0 #DCDCE0 inset',
                borderBottom: '1px solid #DCDCE0'
            }}
        >
            {/* Row 1: Title */}
            <Box sx={{ padding: '16px' }}>
                {!isEditingFlowName ? (
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <Typography
                            variant="h4"
                            sx={{
                                fontWeight: 600,
                                color: '#1a1a1a',
                                fontSize: '1.25rem'
                            }}
                        >
                            {canvas.isDirty && <span style={{ color: '#FA6019' }}>*</span>}
                            {flowName || 'Untitled'}
                        </Typography>
                        {chatflow?.id && (
                            <IconButton
                                size="small"
                                onClick={() => setEditingFlowName(true)}
                                sx={{ color: '#5C5F6A' }}
                            >
                                <IconPencil size={16} />
                            </IconButton>
                        )}
                    </Stack>
                ) : (
                    <Stack direction="row" alignItems="center" spacing={1}>
                        <TextField
                            autoFocus
                            size="small"
                            inputRef={flowNameRef}
                            defaultValue={flowName}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    submitFlowName()
                                } else if (e.key === 'Escape') {
                                    setEditingFlowName(false)
                                }
                            }}
                            sx={{ minWidth: 200 }}
                        />
                        <IconButton
                            size="small"
                            onClick={submitFlowName}
                            sx={{ color: '#22c55e' }}
                        >
                            <IconCheck size={16} />
                        </IconButton>
                        <IconButton
                            size="small"
                            onClick={() => setEditingFlowName(false)}
                            sx={{ color: '#ef4444' }}
                        >
                            <IconX size={16} />
                        </IconButton>
                    </Stack>
                )}
            </Box>

            {/* Row 2: Add nodes button (left) + Preview button (right) */}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ width: '100%', padding: '16px' }}>
                <Button
                    ref={addNodesButtonRef}
                    variant="outlined"
                    onClick={onAddNodes}
                    sx={{
                        display: 'flex',
                        padding: '6px 16px',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: '10px',
                        borderRadius: '4px',
                        border: '1px solid #C6C7CD',
                        background: '#FFF',
                        color: '#26337C',
                        textTransform: 'none',
                        fontWeight: 500,
                        '&:hover': {
                            borderColor: '#26337C',
                            backgroundColor: 'rgba(38, 51, 124, 0.04)'
                        }
                    }}
                >
                    Add nodes
                </Button>
                <Button
                    variant="outlined"
                    startIcon={<ViewIcon sx={{ fontSize: 16 }} />}
                    onClick={onPreview}
                    sx={{
                        display: 'flex',
                        padding: '6px 16px',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: '10px',
                        borderRadius: '4px',
                        border: '1px solid #C6C7CD',
                        background: '#FFF',
                        color: '#26337C',
                        textTransform: 'none',
                        fontWeight: 500,
                        '&:hover': {
                            borderColor: '#26337C',
                            backgroundColor: 'rgba(38, 51, 124, 0.04)'
                        }
                    }}
                >
                    Preview
                </Button>
            </Stack>
        </Box>
    )
}

CanvasHeaderV2.propTypes = {
    chatflow: PropTypes.object,
    onAddNodes: PropTypes.func,
    onPreview: PropTypes.func,
    addNodesButtonRef: PropTypes.object
}

export default CanvasHeaderV2
