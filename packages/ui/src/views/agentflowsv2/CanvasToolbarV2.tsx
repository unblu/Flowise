import PropTypes from 'prop-types'
import { forwardRef, useImperativeHandle, useRef } from 'react'

// material-ui
import { Box, Button } from '@mui/material'

// icons
import { IconEye } from '@tabler/icons-react'

// ==============================|| CANVAS TOOLBAR V2 ||============================== //

interface CanvasToolbarV2Props {
    onAddNodes: () => void
    onPreview: () => void
}

export interface CanvasToolbarV2Ref {
    addNodesButton: HTMLButtonElement | null
    previewButton: HTMLButtonElement | null
}

const CanvasToolbarV2 = forwardRef<CanvasToolbarV2Ref, CanvasToolbarV2Props>(({ onAddNodes, onPreview }, ref) => {
    const addNodesButtonRef = useRef<HTMLButtonElement>(null)
    const previewButtonRef = useRef<HTMLButtonElement>(null)

    useImperativeHandle(ref, () => ({
        addNodesButton: addNodesButtonRef.current,
        previewButton: previewButtonRef.current
    }))

    return (
        <Box
            sx={{
                display: 'flex',
                width: '100%',
                padding: '16px',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#ffffff',
                boxShadow: 'inset 0px -1px 0px 0px #dcdce0'
            }}
        >
            {/* Left: Add nodes button */}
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
                    border: '1px solid #c6c7cd',
                    background: '#ffffff',
                    color: '#26337c',
                    fontFamily: '"Rubik", sans-serif',
                    fontSize: '14px',
                    fontWeight: 500,
                    lineHeight: '20px',
                    textTransform: 'none',
                    '&:hover': {
                        border: '1px solid #c6c7cd',
                        background: '#ffffff',
                        color: '#006cbd'
                    }
                }}
            >
                Add nodes
            </Button>

            {/* Right: Preview button */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Button
                    ref={previewButtonRef}
                    variant="outlined"
                    startIcon={<IconEye size={16} />}
                    onClick={onPreview}
                    sx={{
                        display: 'flex',
                        padding: '6px 16px',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: '4px',
                        borderRadius: '4px',
                        border: '1px solid #c6c7cd',
                        background: '#ffffff',
                        color: '#26337c',
                        fontFamily: '"Rubik", sans-serif',
                        fontSize: '14px',
                        fontWeight: 500,
                        lineHeight: '20px',
                        textTransform: 'none',
                        '&:hover': {
                            border: '1px solid #c6c7cd',
                            background: '#ffffff',
                            color: '#006cbd'
                        },
                        '& .MuiButton-startIcon': {
                            marginRight: '4px',
                            marginLeft: 0
                        }
                    }}
                >
                    Preview
                </Button>
            </Box>
        </Box>
    )
})

CanvasToolbarV2.displayName = 'CanvasToolbarV2'

CanvasToolbarV2.propTypes = {
    onAddNodes: PropTypes.func.isRequired,
    onPreview: PropTypes.func.isRequired
}

export default CanvasToolbarV2
