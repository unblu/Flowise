import type { Meta, StoryObj } from '@storybook/react'
import NodeTooltip from '@/ui-component/tooltip/NodeTooltip'
import { Box, Typography, Chip } from '@mui/material'
import { IconRobot } from '@tabler/icons-react'

const meta: Meta<typeof NodeTooltip> = {
    title: 'Flowise/Components/Tooltip/NodeTooltip',
    component: NodeTooltip,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A styled MUI Tooltip for React Flow nodes. Uses custom theme colors for background and text with shadow effect.'
            }
        }
    },
    argTypes: {
        title: {
            description: 'Content to display in the tooltip',
            control: 'text'
        },
        placement: {
            description: 'Tooltip placement',
            control: 'select',
            options: ['top', 'bottom', 'left', 'right', 'top-start', 'top-end', 'bottom-start', 'bottom-end']
        }
    }
}

export default meta
type Story = StoryObj<typeof NodeTooltip>

export const Default: Story = {
    args: {
        title: 'ChatOpenAI Node',
        placement: 'top',
        children: (
            <Box
                sx={{
                    p: 2,
                    border: '1px solid #ccc',
                    borderRadius: 1,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1
                }}
            >
                <IconRobot size={24} />
                <Typography>Hover over me</Typography>
            </Box>
        )
    }
}

export const WithDescription: Story = {
    args: {
        title: (
            <Box>
                <Typography variant='subtitle2' fontWeight='bold'>
                    OpenAI Chat Model
                </Typography>
                <Typography variant='caption'>GPT-4 based conversational AI</Typography>
            </Box>
        ),
        placement: 'right',
        children: (
            <Chip label='ChatOpenAI' icon={<IconRobot size={16} />} sx={{ cursor: 'pointer' }} />
        )
    }
}

export const TopPlacement: Story = {
    args: {
        title: 'Tooltip above the element',
        placement: 'top',
        children: (
            <Box sx={{ p: 2, bgcolor: 'primary.main', color: 'white', borderRadius: 1, cursor: 'pointer' }}>
                <Typography>Top Tooltip</Typography>
            </Box>
        )
    }
}

export const BottomPlacement: Story = {
    args: {
        title: 'Tooltip below the element',
        placement: 'bottom',
        children: (
            <Box sx={{ p: 2, bgcolor: 'secondary.main', color: 'white', borderRadius: 1, cursor: 'pointer' }}>
                <Typography>Bottom Tooltip</Typography>
            </Box>
        )
    }
}

export const LeftPlacement: Story = {
    args: {
        title: 'Tooltip on the left',
        placement: 'left',
        children: (
            <Box sx={{ p: 2, bgcolor: 'success.main', color: 'white', borderRadius: 1, cursor: 'pointer' }}>
                <Typography>Left Tooltip</Typography>
            </Box>
        )
    }
}

export const RightPlacement: Story = {
    args: {
        title: 'Tooltip on the right',
        placement: 'right',
        children: (
            <Box sx={{ p: 2, bgcolor: 'warning.main', color: 'white', borderRadius: 1, cursor: 'pointer' }}>
                <Typography>Right Tooltip</Typography>
            </Box>
        )
    }
}

export const NodeExample: Story = {
    args: {
        title: (
            <Box sx={{ p: 0.5 }}>
                <Typography variant='subtitle2' fontWeight='bold'>
                    Vector Store Retriever
                </Typography>
                <Typography variant='caption' display='block'>
                    Retrieves relevant documents from vector store
                </Typography>
                <Typography variant='caption' color='text.secondary'>
                    Input: Query | Output: Documents
                </Typography>
            </Box>
        ),
        placement: 'top',
        children: (
            <Box
                sx={{
                    width: 200,
                    p: 2,
                    border: '2px solid',
                    borderColor: 'primary.main',
                    borderRadius: 2,
                    bgcolor: 'background.paper',
                    cursor: 'pointer',
                    '&:hover': {
                        boxShadow: 3
                    }
                }}
            >
                <Typography variant='subtitle2'>Retriever</Typography>
                <Typography variant='caption' color='text.secondary'>
                    Pinecone
                </Typography>
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Example of NodeTooltip used with a React Flow node representation'
            }
        }
    }
}
