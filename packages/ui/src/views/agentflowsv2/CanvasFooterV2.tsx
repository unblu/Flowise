import PropTypes from 'prop-types'

// material-ui
import { Box, Button } from '@mui/material'

// ==============================|| CANVAS FOOTER V2 ||============================== //

const CanvasFooterV2 = ({ onSave }) => {
    return (
        <Box
            sx={{
                display: 'flex',
                width: '100%',
                padding: '16px 32px',
                justifyContent: 'flex-end',
                alignItems: 'center',
                gap: '8px',
                position: 'absolute',
                right: 0,
                bottom: 0,
                left: 0,
                background: '#ffffff',
                boxShadow: 'inset 0px 1px 0px 0px #dcdce0',
                zIndex: 1000
            }}
        >
            <Button
                variant="contained"
                onClick={onSave}
                sx={{
                    display: 'flex',
                    padding: '6px 16px',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: '4px',
                    borderRadius: '4px',
                    backgroundColor: '#fa6019',
                    color: '#ffffff',
                    fontFamily: '"Rubik", sans-serif',
                    fontSize: '14px',
                    fontWeight: 500,
                    lineHeight: '20px',
                    textTransform: 'none',
                    boxShadow: 'none',
                    '&:hover': {
                        backgroundColor: '#e55516',
                        boxShadow: 'none'
                    }
                }}
            >
                Save
            </Button>
        </Box>
    )
}

CanvasFooterV2.propTypes = {
    onSave: PropTypes.func
}

export default CanvasFooterV2
