import { createPortal } from 'react-dom'
import PropTypes from 'prop-types'

import { Dialog, DialogContent, DialogTitle, Box, Typography, IconButton } from '@mui/material'
import ChatMessage from './ChatMessage'
import { IconEraser, IconArrowsMinimize, IconX } from '@tabler/icons-react'

const titleStyle = {
    fontFamily: '"Rubik", sans-serif',
    fontWeight: 500,
    fontSize: '14px',
    lineHeight: '20px',
    color: '#26337c'
}

const iconButtonBase = {
    color: '#5c5f6a',
    '&:hover': { color: '#26337c', backgroundColor: 'rgba(38, 51, 124, 0.1)' }
}

const iconButtonDanger = {
    color: '#5c5f6a',
    '&:hover': { color: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.1)' }
}

function ChatExpandDialog({ show, dialogProps, isAgentCanvas, onClear, onCollapse, onCancel, previews, setPreviews }) {
    const portalElement = document.getElementById('portal')

    const component = show ? (
        <Dialog
            open={show}
            fullWidth
            maxWidth='md'
            onClose={onCancel}
            aria-labelledby='alert-dialog-title'
            aria-describedby='alert-dialog-description'
            sx={{ overflow: 'visible' }}
        >
            <DialogTitle sx={{ fontSize: '1rem', p: 1.5 }} id='alert-dialog-title'>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography sx={titleStyle}>Preview</Typography>
                    <Box sx={{ display: 'flex', gap: '4px' }}>
                        <IconButton size='small' onClick={onClear} title='Clear Chat History' sx={iconButtonDanger}>
                            <IconEraser size={18} />
                        </IconButton>
                        <IconButton size='small' onClick={onCollapse} title='Collapse' sx={iconButtonBase}>
                            <IconArrowsMinimize size={18} />
                        </IconButton>
                        <IconButton size='small' onClick={onCancel} title='Close' sx={iconButtonBase}>
                            <IconX size={18} />
                        </IconButton>
                    </Box>
                </Box>
            </DialogTitle>
            <DialogContent
                className='cloud-dialog-wrapper'
                sx={{ display: 'flex', justifyContent: 'flex-end', flexDirection: 'column', p: 0 }}
            >
                <ChatMessage
                    isDialog={true}
                    open={dialogProps.open}
                    isAgentCanvas={isAgentCanvas}
                    chatflowid={dialogProps.chatflowid}
                    previews={previews}
                    setPreviews={setPreviews}
                />
            </DialogContent>
        </Dialog>
    ) : null

    return createPortal(component, portalElement)
}

ChatExpandDialog.propTypes = {
    show: PropTypes.bool,
    dialogProps: PropTypes.object,
    isAgentCanvas: PropTypes.bool,
    onClear: PropTypes.func,
    onCollapse: PropTypes.func,
    onCancel: PropTypes.func,
    previews: PropTypes.array,
    setPreviews: PropTypes.func
}

export default ChatExpandDialog
