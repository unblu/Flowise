import type { Meta, StoryObj } from '@storybook/react'
import ThumbsDownButton from '@/ui-component/button/ThumbsDownButton'
import { fn } from 'storybook/test'
import { Box, Typography } from '@mui/material'
import ThumbsUpButton from '@/ui-component/button/ThumbsUpButton'
import { useState } from 'react'

const meta: Meta<typeof ThumbsDownButton> = {
    title: 'Flowise/Components/Button/ThumbsDownButton',
    component: ThumbsDownButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Feedback icon button showing thumbs down icon. Changes color when rating is THUMBS_DOWN. Supports disabled and loading states. Uses Tabler Icons.'
            }
        }
    },
    argTypes: {
        rating: {
            description: 'Current rating state',
            control: 'select',
            options: [undefined, 'THUMBS_UP', 'THUMBS_DOWN']
        },
        isDisabled: {
            description: 'Disable the button',
            control: 'boolean'
        },
        isLoading: {
            description: 'Show loading state',
            control: 'boolean'
        },
        onClick: {
            description: 'Click handler'
        }
    },
    args: {
        onClick: fn()
    }
}

export default meta
type Story = StoryObj<typeof ThumbsDownButton>

export const Default: Story = {
    args: {
        rating: undefined
    }
}

export const Selected: Story = {
    args: {
        rating: 'THUMBS_DOWN'
    },
    parameters: {
        docs: {
            description: {
                story: 'When rating is THUMBS_DOWN, the icon color changes to gray'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        isDisabled: true
    }
}

export const Loading: Story = {
    args: {
        isLoading: true
    }
}

export const WithFeedbackForm: Story = {
    render: () => {
        const [rating, setRating] = useState<string | undefined>(undefined)
        const [showForm, setShowForm] = useState(false)

        const handleThumbsDown = () => {
            setRating('THUMBS_DOWN')
            setShowForm(true)
        }

        return (
            <Box sx={{ width: 350 }}>
                <Box
                    sx={{
                        p: 2,
                        bgcolor: 'grey.100',
                        borderRadius: 2,
                        mb: 1
                    }}
                >
                    <Typography variant='body2'>AI Response content here...</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, mb: showForm ? 2 : 0 }}>
                    <ThumbsUpButton rating={rating} onClick={() => setRating('THUMBS_UP')} />
                    <ThumbsDownButton rating={rating} onClick={handleThumbsDown} />
                </Box>
                {showForm && (
                    <Box
                        sx={{
                            p: 2,
                            border: '1px solid',
                            borderColor: 'warning.main',
                            borderRadius: 1,
                            bgcolor: 'warning.light'
                        }}
                    >
                        <Typography variant='body2' sx={{ mb: 1 }}>
                            What was wrong with this response?
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                            (Feedback form would appear here)
                        </Typography>
                    </Box>
                )}
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'ThumbsDown can trigger a feedback form to collect more details'
            }
        }
    }
}

export const AllStates: Story = {
    render: () => (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant='caption' sx={{ width: 80 }}>
                    Default:
                </Typography>
                <ThumbsDownButton />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant='caption' sx={{ width: 80 }}>
                    Selected:
                </Typography>
                <ThumbsDownButton rating='THUMBS_DOWN' />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant='caption' sx={{ width: 80 }}>
                    Disabled:
                </Typography>
                <ThumbsDownButton isDisabled />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography variant='caption' sx={{ width: 80 }}>
                    Loading:
                </Typography>
                <ThumbsDownButton isLoading />
            </Box>
        </Box>
    )
}
