import type { Meta, StoryObj } from '@storybook/react'
import MoreItemsTooltip from '@/ui-component/tooltip/MoreItemsTooltip'
import { Box, Typography, Avatar, AvatarGroup } from '@mui/material'

const meta: Meta<typeof MoreItemsTooltip> = {
    title: 'Flowise/Components/Tooltip/MoreItemsTooltip',
    component: MoreItemsTooltip,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A tooltip showing overflow items as a numbered list. Wraps children and displays additional items that do not fit in the main view.'
            }
        }
    },
    argTypes: {
        images: {
            description: 'Array of image objects with imageSrc and label properties'
        },
        children: {
            description: 'The element that triggers the tooltip on hover'
        }
    }
}

export default meta
type Story = StoryObj<typeof MoreItemsTooltip>

export const Default: Story = {
    args: {
        images: [
            { imageSrc: '/icon1.png', label: 'OpenAI' },
            { imageSrc: '/icon2.png', label: 'Anthropic' },
            { imageSrc: '/icon3.png', label: 'Google AI' }
        ],
        children: (
            <Typography sx={{ cursor: 'pointer', color: 'primary.main' }}>
                + 3 More
            </Typography>
        )
    }
}

export const SingleItem: Story = {
    args: {
        images: [{ label: 'Pinecone Vector Store' }],
        children: (
            <Typography sx={{ cursor: 'pointer', color: 'text.secondary' }}>
                + 1 More
            </Typography>
        )
    }
}

export const ManyItems: Story = {
    args: {
        images: [
            { label: 'PDF Loader' },
            { label: 'CSV Loader' },
            { label: 'JSON Loader' },
            { label: 'Text Splitter' },
            { label: 'Embeddings' },
            { label: 'Vector Store' },
            { label: 'Retriever' }
        ],
        children: (
            <Typography sx={{ cursor: 'pointer', color: 'primary.main', fontWeight: 500 }}>
                + 7 More
            </Typography>
        )
    }
}

export const WithAvatarGroup: Story = {
    decorators: [
        () => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <AvatarGroup max={3}>
                    <Avatar sx={{ width: 30, height: 30 }}>A</Avatar>
                    <Avatar sx={{ width: 30, height: 30 }}>B</Avatar>
                    <Avatar sx={{ width: 30, height: 30 }}>C</Avatar>
                </AvatarGroup>
                <MoreItemsTooltip
                    images={[
                        { label: 'Document Loader D' },
                        { label: 'Document Loader E' },
                        { label: 'Document Loader F' }
                    ]}
                >
                    <Typography sx={{ cursor: 'pointer', fontSize: '0.875rem' }}>
                        + 3 More
                    </Typography>
                </MoreItemsTooltip>
            </Box>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'Used alongside an AvatarGroup to show overflow items'
            }
        }
    }
}

export const InCardContext: Story = {
    decorators: [
        () => (
            <Box
                sx={{
                    p: 2,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                    width: 280
                }}
            >
                <Typography variant='h6' gutterBottom>
                    Multi-Model Pipeline
                </Typography>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                    Uses multiple AI models for processing
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {['GPT-4', 'Claude', 'Gemini'].map((model) => (
                            <Box
                                key={model}
                                sx={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: '50%',
                                    bgcolor: 'grey.300',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.7rem'
                                }}
                            >
                                {model[0]}
                            </Box>
                        ))}
                    </Box>
                    <MoreItemsTooltip
                        images={[
                            { label: 'Mistral' },
                            { label: 'Llama 2' },
                            { label: 'Cohere' },
                            { label: 'AI21' }
                        ]}
                    >
                        <Typography
                            sx={{
                                cursor: 'pointer',
                                fontSize: '0.85rem',
                                color: 'text.secondary'
                            }}
                        >
                            + 4 More
                        </Typography>
                    </MoreItemsTooltip>
                </Box>
            </Box>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'MoreItemsTooltip used in a card to show additional items'
            }
        }
    }
}

export const EmptyImages: Story = {
    args: {
        images: [],
        children: <Typography>This text shows without tooltip (empty images)</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'When images array is empty, children render without tooltip wrapper'
            }
        }
    }
}

export const NoImages: Story = {
    args: {
        images: undefined,
        children: <Typography>This text shows without tooltip (no images prop)</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'When images prop is undefined, children render without tooltip wrapper'
            }
        }
    }
}
