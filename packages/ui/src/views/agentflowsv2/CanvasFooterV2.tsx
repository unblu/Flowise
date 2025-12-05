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
                background: '#FFFFFF',
                boxShadow: '0 1px 0 0 #DCDCE0 inset',
                borderTop: '1px solid #DCDCE0',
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
                    backgroundColor: '#FA6019',
                    color: '#FFFFFF',
                    textTransform: 'none',
                    fontWeight: 500,
                    '&:hover': {
                        backgroundColor: '#e55516'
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
