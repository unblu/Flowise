import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'

// material-ui
import { Box, Stack, TextField, Typography, IconButton } from '@mui/material'

// icons
import { IconCheck, IconX, IconPencil } from '@tabler/icons-react'

// project imports
import { SET_CHATFLOW } from '@/store/actions'

// API
import chatflowsApi from '@/api/chatflows'

// Hooks
import useApi from '@/hooks/useApi'

// ==============================|| CANVAS HEADER V2 ||============================== //

const CanvasHeaderV2 = ({ chatflow }) => {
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
                gap: '4px',
                alignItems: 'flex-start',
                justifyContent: 'center',
                padding: '24px 16px 16px 16px',
                background: '#ffffff'
            }}
        >
            {/* Workflow Name */}
            {!isEditingFlowName ? (
                <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography
                        sx={{
                            fontFamily: '"Rubik", sans-serif',
                            fontWeight: 500,
                            fontSize: '24px',
                            lineHeight: '32px',
                            color: '#5c5f6a'
                        }}
                    >
                        {canvas.isDirty && <span style={{ color: '#fa6019' }}>*</span>}
                        {flowName || 'Untitled'}
                    </Typography>
                    {chatflow?.id && (
                        <IconButton
                            size="small"
                            onClick={() => setEditingFlowName(true)}
                            sx={{ color: '#5c5f6a' }}
                        >
                            <IconPencil size={18} />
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
                        sx={{
                            minWidth: 200,
                            '& .MuiOutlinedInput-root': {
                                fontFamily: '"Rubik", sans-serif',
                                fontSize: '24px',
                                fontWeight: 500,
                                '& input': {
                                    padding: '4px 8px'
                                }
                            }
                        }}
                    />
                    <IconButton
                        size="small"
                        onClick={submitFlowName}
                        sx={{ color: '#22c55e' }}
                    >
                        <IconCheck size={18} />
                    </IconButton>
                    <IconButton
                        size="small"
                        onClick={() => setEditingFlowName(false)}
                        sx={{ color: '#ef4444' }}
                    >
                        <IconX size={18} />
                    </IconButton>
                </Stack>
            )}
        </Box>
    )
}

CanvasHeaderV2.propTypes = {
    chatflow: PropTypes.object
}

export default CanvasHeaderV2
