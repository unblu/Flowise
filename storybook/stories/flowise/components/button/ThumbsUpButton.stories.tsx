import type { Meta, StoryObj } from '@storybook/react'
import ThumbsUpButton from '@/ui-component/button/ThumbsUpButton'
import { fn } from 'storybook/test'
import { Box, Typography } from '@mui/material'
import ThumbsDownButton from '@/ui-component/button/ThumbsDownButton'
import { useState } from 'react'

const meta: Meta<typeof ThumbsUpButton> = {
    title: 'Flowise/Components/Button/ThumbsUpButton',
    component: ThumbsUpButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Feedback icon button showing thumbs up icon. Changes color when rating is THUMBS_UP. Supports disabled and loading states. Uses Tabler Icons.'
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
type Story = StoryObj<typeof ThumbsUpButton>

export const Default: Story = {
    args: {
        rating: undefined
    }
}

export const Selected: Story = {
    args: {
        rating: 'THUMBS_UP'
    },
    parameters: {
        docs: {
            description: {
                story: 'When rating is THUMBS_UP, the icon color changes to gray'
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

export const WithThumbsDown: Story = {
    render: () => {
        const [rating, setRating] = useState<string | undefined>(undefined)

        const handleThumbsUp = () => {
            setRating(rating === 'THUMBS_UP' ? undefined : 'THUMBS_UP')
        }

        const handleThumbsDown = () => {
            setRating(rating === 'THUMBS_DOWN' ? undefined : 'THUMBS_DOWN')
        }

        return (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ThumbsUpButton rating={rating} onClick={handleThumbsUp} />
                <ThumbsDownButton rating={rating} onClick={handleThumbsDown} />
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'ThumbsUp and ThumbsDown buttons used together for feedback'
            }
        }
    }
}

export const FeedbackWidget: Story = {
    render: () => {
        const [rating, setRating] = useState<string | undefined>(undefined)

        return (
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    p: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1
                }}
            >
                <Typography variant='body2'>Was this response helpful?</Typography>
                <ThumbsUpButton rating={rating} onClick={() => setRating('THUMBS_UP')} />
                <ThumbsDownButton rating={rating} onClick={() => setRating('THUMBS_DOWN')} />
            </Box>
        )
    }
}

export const InChatMessage: Story = {
    render: () => {
        const [rating, setRating] = useState<string | undefined>(undefined)

        return (
            <Box sx={{ maxWidth: 400 }}>
                <Box
                    sx={{
                        p: 2,
                        bgcolor: 'grey.100',
                        borderRadius: 2,
                        mb: 1
                    }}
                >
                    <Typography variant='body2'>
                        Based on the documents provided, the answer to your question is that RAG (Retrieval-Augmented Generation) combines
                        retrieval and generation to provide more accurate responses.
                    </Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
                    <ThumbsUpButton rating={rating} onClick={() => setRating('THUMBS_UP')} />
                    <ThumbsDownButton rating={rating} onClick={() => setRating('THUMBS_DOWN')} />
                </Box>
            </Box>
        )
    }
}
