import type { Meta, StoryObj } from '@storybook/react'
import NodeCardWrapper from '@/ui-component/cards/NodeCardWrapper'
import { Box, Typography, Chip } from '@mui/material'
import { IconRobot } from '@tabler/icons-react'

const meta: Meta<typeof NodeCardWrapper> = {
    title: 'Flowise/Components/Card/NodeCardWrapper',
    component: NodeCardWrapper,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Wrapper card component for React Flow nodes in the canvas editor. Provides consistent styling with background, border radius, and shadow. Used as the outer container for all node types in the visual flow builder.'
            }
        }
    },
    argTypes: {
        children: {
            description: 'Content to display inside the node card'
        }
    }
}

export default meta
type Story = StoryObj<typeof NodeCardWrapper>

export const Default: Story = {
    args: {
        children: (
            <Box sx={{ p: 1 }}>
                <Typography variant='h6'>Node Title</Typography>
                <Typography variant='body2' color='text.secondary'>
                    This is a node card wrapper used in React Flow.
                </Typography>
            </Box>
        )
    }
}

export const LLMNode: Story = {
    args: {
        children: (
            <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                    <IconRobot size={24} />
                    <Typography variant='subtitle1' fontWeight={500}>
                        ChatOpenAI
                    </Typography>
                </Box>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 1 }}>
                    OpenAI Chat Model
                </Typography>
                <Chip label='GPT-4' size='small' color='primary' />
            </Box>
        )
    }
}

export const WithInputOutput: Story = {
    args: {
        children: (
            <Box>
                <Typography variant='subtitle1' fontWeight={500} sx={{ mb: 1 }}>
                    Text Splitter
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main' }} />
                        <Typography variant='caption'>Input: Document</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'info.main' }} />
                        <Typography variant='caption'>Output: Chunks[]</Typography>
                    </Box>
                </Box>
            </Box>
        )
    }
}

export const MultipleNodes: Story = {
    decorators: [
        () => (
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                <NodeCardWrapper>
                    <Box>
                        <Typography variant='subtitle2'>Document Loader</Typography>
                        <Typography variant='caption' color='text.secondary'>
                            PDF, TXT, CSV
                        </Typography>
                    </Box>
                </NodeCardWrapper>
                <NodeCardWrapper>
                    <Box>
                        <Typography variant='subtitle2'>Vector Store</Typography>
                        <Typography variant='caption' color='text.secondary'>
                            Pinecone
                        </Typography>
                    </Box>
                </NodeCardWrapper>
                <NodeCardWrapper>
                    <Box>
                        <Typography variant='subtitle2'>Retriever</Typography>
                        <Typography variant='caption' color='text.secondary'>
                            Similarity Search
                        </Typography>
                    </Box>
                </NodeCardWrapper>
            </Box>
        )
    ]
}
