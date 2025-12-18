import { memo, useState, useEffect, useContext } from 'react'
import { useDispatch } from 'react-redux'
import PropTypes from 'prop-types'

import { ClickAwayListener, Paper, Button, Box, Typography, IconButton, Popper } from '@mui/material'
import { IconX, IconEraser, IconArrowsMaximize } from '@tabler/icons-react'

// project import
import Transitions from '@/ui-component/extended/Transitions'
import ChatMessage from './ChatMessage'
import ChatExpandDialog from './ChatExpandDialog'

// api
import chatmessageApi from '@/api/chatmessage'

// Hooks
import useConfirm from '@/hooks/useConfirm'
import useNotifier from '@/utils/useNotifier'
import { flowContext } from '@/store/context/ReactFlowContext'

// Const
import { enqueueSnackbar as enqueueSnackbarAction, closeSnackbar as closeSnackbarAction } from '@/store/actions'

// Utils
import { getLocalStorageChatflow, removeLocalStorageChatHistory } from '@/utils/genericHelper'

const ChatPopUp = ({ chatflowid, isAgentCanvas, onOpenChange, externalOpen, anchorEl }) => {
    const { confirm } = useConfirm()
    const dispatch = useDispatch()
    const { clearAgentflowNodeStatus } = useContext(flowContext)

    useNotifier()
    const enqueueSnackbar = (...args) => dispatch(enqueueSnackbarAction(...args))
    const closeSnackbar = (...args) => dispatch(closeSnackbarAction(...args))

    const [open, setOpen] = useState(false)
    const [showExpandDialog, setShowExpandDialog] = useState(false)
    const [expandDialogProps, setExpandDialogProps] = useState({})
    const [previews, setPreviews] = useState([])

    const handleClose = () => {
        setOpen(false)
        if (onOpenChange) onOpenChange(false)
    }

    const expandChat = () => {
        const props = {
            open: true,
            chatflowid: chatflowid
        }
        setExpandDialogProps(props)
        setShowExpandDialog(true)
    }

    const resetChatDialog = () => {
        const props = {
            ...expandDialogProps,
            open: false
        }
        setExpandDialogProps(props)
        clearAgentflowNodeStatus()
        setTimeout(() => {
            const resetProps = {
                ...expandDialogProps,
                open: true
            }
            setExpandDialogProps(resetProps)
        }, 500)
    }

    const clearChat = async () => {
        const confirmPayload = {
            title: `Clear Chat History`,
            description: `Are you sure you want to clear all chat history?`,
            confirmButtonName: 'Clear',
            cancelButtonName: 'Cancel'
        }
        const isConfirmed = await confirm(confirmPayload)

        if (isConfirmed) {
            try {
                const objChatDetails = getLocalStorageChatflow(chatflowid)
                if (!objChatDetails.chatId) return
                await chatmessageApi.deleteChatmessage(chatflowid, { chatId: objChatDetails.chatId, chatType: 'INTERNAL' })
                removeLocalStorageChatHistory(chatflowid)
                resetChatDialog()
                enqueueSnackbar({
                    message: 'Succesfully cleared all chat history',
                    options: {
                        key: new Date().getTime() + Math.random(),
                        variant: 'success',
                        action: (key) => (
                            <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                                <IconX />
                            </Button>
                        )
                    }
                })
            } catch (error) {
                enqueueSnackbar({
                    message: typeof error.response.data === 'object' ? error.response.data.message : error.response.data,
                    options: {
                        key: new Date().getTime() + Math.random(),
                        variant: 'error',
                        persist: true,
                        action: (key) => (
                            <Button style={{ color: 'white' }} onClick={() => closeSnackbar(key)}>
                                <IconX />
                            </Button>
                        )
                    }
                })
            }
        }
    }

    // Handle external open state
    useEffect(() => {
        if (externalOpen !== undefined && externalOpen !== open) {
            setOpen(externalOpen)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [externalOpen])

    return (
        <>
            <Popper
                placement='bottom-end'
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
                        <ClickAwayListener
                            onClickAway={handleClose}
                            mouseEvent={open ? 'onClick' : false}
                            touchEvent={open ? 'onTouchEnd' : false}
                        >
                            <Paper
                                elevation={0}
                                sx={{
                                    borderRadius: '4px',
                                    overflow: 'hidden',
                                    minWidth: 360,
                                    maxWidth: 420,
                                    maxHeight: 'calc(100vh - 150px)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    backgroundColor: '#ffffff',
                                    boxShadow: '0px 8px 16px -4px rgba(54,56,62,0.25), 0px 2px 6px -2px rgba(54,56,62,0.25), 0px 0px 1px rgba(54,56,62,0.25)'
                                }}
                            >
                                {/* Header with title and action buttons */}
                                <Box
                                    sx={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        p: '16px',
                                        borderBottom: '1px solid #dcdce0',
                                        flexShrink: 0
                                    }}
                                >
                                        <Typography
                                            sx={{
                                                fontFamily: '"Rubik", sans-serif',
                                                fontWeight: 500,
                                                fontSize: '14px',
                                                lineHeight: '20px',
                                                color: '#26337c'
                                            }}
                                        >
                                            Preview
                                        </Typography>
                                        <Box sx={{ display: 'flex', gap: '4px' }}>
                                            <IconButton
                                                size='small'
                                                onClick={clearChat}
                                                title='Clear Chat History'
                                                sx={{
                                                    color: '#5c5f6a',
                                                    '&:hover': { color: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.1)' }
                                                }}
                                            >
                                                <IconEraser size={18} />
                                            </IconButton>
                                            <IconButton
                                                size='small'
                                                onClick={expandChat}
                                                title='Expand Chat'
                                                sx={{
                                                    color: '#5c5f6a',
                                                    '&:hover': { color: '#26337c', backgroundColor: 'rgba(38, 51, 124, 0.1)' }
                                                }}
                                            >
                                                <IconArrowsMaximize size={18} />
                                            </IconButton>
                                            <IconButton
                                                size='small'
                                                onClick={handleClose}
                                                title='Close'
                                                sx={{
                                                    color: '#5c5f6a',
                                                    '&:hover': { color: '#26337c', backgroundColor: 'rgba(38, 51, 124, 0.1)' }
                                                }}
                                            >
                                                <IconX size={18} />
                                            </IconButton>
                                        </Box>
                                    </Box>
                                {/* Chat content - scrollable container */}
                                <Box sx={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
                                    <ChatMessage
                                        isAgentCanvas={isAgentCanvas}
                                        chatflowid={chatflowid}
                                        open={open}
                                        previews={previews}
                                        setPreviews={setPreviews}
                                    />
                                </Box>
                            </Paper>
                        </ClickAwayListener>
                    </Transitions>
                )}
            </Popper>
            <ChatExpandDialog
                show={showExpandDialog}
                dialogProps={expandDialogProps}
                isAgentCanvas={isAgentCanvas}
                onClear={clearChat}
                onCancel={() => setShowExpandDialog(false)}
                previews={previews}
                setPreviews={setPreviews}
            ></ChatExpandDialog>
        </>
    )
}

ChatPopUp.propTypes = {
    chatflowid: PropTypes.string,
    isAgentCanvas: PropTypes.bool,
    onOpenChange: PropTypes.func,
    externalOpen: PropTypes.bool,
    anchorEl: PropTypes.object
}

export default memo(ChatPopUp)
