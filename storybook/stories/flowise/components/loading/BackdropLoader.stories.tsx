import type { Meta, StoryObj } from '@storybook/react'
import { BackdropLoader } from '@/ui-component/loading/BackdropLoader'
import { useState } from 'react'
import { Button, Box, Typography } from '@mui/material'

const meta: Meta<typeof BackdropLoader> = {
    title: 'Flowise/Components/Loading/BackdropLoader',
    component: BackdropLoader,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A full-screen backdrop with a centered circular spinner. Uses MUI Backdrop with high z-index. Controlled via the `open` prop.'
            }
        }
    },
    argTypes: {
        open: {
            description: 'Controls whether the backdrop is visible',
            control: 'boolean'
        }
    }
}

export default meta
type Story = StoryObj<typeof BackdropLoader>

export const Closed: Story = {
    args: {
        open: false
    },
    decorators: [
        (Story) => (
            <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant='body1' sx={{ mb: 2 }}>
                    The BackdropLoader is currently closed.
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                    Set open=true in the controls to see the loader.
                </Typography>
                <Story />
            </Box>
        )
    ]
}

export const Open: Story = {
    args: {
        open: true
    },
    parameters: {
        docs: {
            description: {
                story: 'When open, the backdrop covers the entire screen with a semi-transparent overlay and shows a circular progress indicator.'
            }
        }
    }
}

export const Interactive: Story = {
    render: () => {
        const [open, setOpen] = useState(false)

        const handleOpen = () => {
            setOpen(true)
            // Auto-close after 3 seconds for demo
            setTimeout(() => setOpen(false), 3000)
        }

        return (
            <Box sx={{ p: 4, textAlign: 'center' }}>
                <Typography variant='body1' sx={{ mb: 2 }}>
                    Click the button to show the loader for 3 seconds.
                </Typography>
                <Button variant='contained' onClick={handleOpen}>
                    Show Loader
                </Button>
                <BackdropLoader open={open} />
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Interactive demo showing how the BackdropLoader can be toggled programmatically.'
            }
        }
    }
}

export const WithContent: Story = {
    args: {
        open: true
    },
    decorators: [
        (Story) => (
            <Box sx={{ p: 4 }}>
                <Typography variant='h4' sx={{ mb: 2 }}>
                    Dashboard
                </Typography>
                <Typography variant='body1' sx={{ mb: 2 }}>
                    This content is behind the backdrop loader.
                </Typography>
                <Box sx={{ display: 'flex', gap: 2 }}>
                    <Button variant='contained' disabled>
                        Button 1
                    </Button>
                    <Button variant='outlined' disabled>
                        Button 2
                    </Button>
                </Box>
                <Story />
            </Box>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'The backdrop covers all content and prevents interaction while loading.'
            }
        }
    }
}
