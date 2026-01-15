import type { Meta, StoryObj } from '@storybook/react'
import ItemCard from '@/ui-component/cards/ItemCard'
import { fn } from 'storybook/test'
import { IconRobot, IconBrain, IconDatabase } from '@tabler/icons-react'

const meta: Meta<typeof ItemCard> = {
    title: 'Flowise/Components/Card/ItemCard',
    component: ItemCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Clickable card for displaying chatflows, agents, or templates in a grid. Shows name, description (truncated to 3 lines), optional icon/color badge, and integration images/icons. Used in the marketplace and flow listings.'
            }
        }
    },
    decorators: [
        (Story) => (
            <div style={{ width: '300px' }}>
                <Story />
            </div>
        )
    ],
    argTypes: {
        data: {
            description: 'Card data object with name, description, iconSrc, color'
        },
        images: {
            description: 'Array of image objects with imageSrc and label'
        },
        icons: {
            description: 'Array of icon objects with icon component, color, and name'
        },
        onClick: {
            description: 'Click handler for the card'
        }
    },
    args: {
        onClick: fn()
    }
}

export default meta
type Story = StoryObj<typeof ItemCard>

export const Default: Story = {
    args: {
        data: {
            name: 'My Chatflow',
            description: 'A simple chatflow for answering questions about documents.'
        }
    }
}

export const WithIcon: Story = {
    args: {
        data: {
            name: 'Document Q&A',
            description: 'Upload documents and ask questions. Uses RAG pipeline with vector store.',
            iconSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico'
        }
    }
}

export const WithColor: Story = {
    args: {
        data: {
            name: 'Custom Agent',
            description: 'An agent with custom tools and memory for complex tasks.',
            color: '#2196f3'
        }
    }
}

export const WithImages: Story = {
    args: {
        data: {
            name: 'Multi-Model Flow',
            description: 'A flow that uses multiple LLM providers.'
        },
        images: [
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'OpenAI' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Anthropic' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Google' }
        ]
    }
}

export const WithIcons: Story = {
    args: {
        data: {
            name: 'Agent with Tools',
            description: 'An agent equipped with multiple tools for various tasks.'
        },
        icons: [
            { icon: IconRobot, color: '#4caf50', name: 'Robot' },
            { icon: IconBrain, color: '#9c27b0', name: 'AI Brain' },
            { icon: IconDatabase, color: '#ff9800', name: 'Database' }
        ]
    }
}

export const WithManyItems: Story = {
    args: {
        data: {
            name: 'Complex Pipeline',
            description: 'A comprehensive flow with many integrations and tools.'
        },
        images: [
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Tool 1' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Tool 2' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Tool 3' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Tool 4' },
            { imageSrc: 'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico', label: 'Tool 5' }
        ]
    }
}

export const LongDescription: Story = {
    args: {
        data: {
            name: 'Advanced RAG Pipeline with Multiple Vector Stores',
            description:
                'This is a very long description that demonstrates how the card handles text overflow. It should be truncated after three lines with an ellipsis. The card maintains a consistent height regardless of content length.'
        }
    }
}

export const TemplateName: Story = {
    args: {
        data: {
            name: 'Internal Name',
            templateName: 'Display Template Name',
            description: 'When templateName is provided, it is displayed instead of name.'
        }
    }
}
