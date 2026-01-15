import type { Meta, StoryObj } from '@storybook/react'
import StarterPromptsCard from '@/ui-component/cards/StarterPromptsCard'
import { fn } from 'storybook/test'

const meta: Meta<typeof StarterPromptsCard> = {
    title: 'Flowise/Components/Card/StarterPromptsCard',
    component: StarterPromptsCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Displays clickable prompt chips to help users start a conversation. Shows suggested prompts as horizontal chips that trigger onPromptClick when selected. Used in chat interfaces to guide initial user interactions.'
            }
        }
    },
    argTypes: {
        starterPrompts: {
            description: 'Array of prompt objects with prompt text'
        },
        isGrid: {
            description: 'Use grid layout (full width) instead of max 400px',
            control: 'boolean'
        },
        onPromptClick: {
            description: 'Callback when a prompt chip is clicked'
        }
    },
    args: {
        onPromptClick: fn(),
        isGrid: false
    }
}

export default meta
type Story = StoryObj<typeof StarterPromptsCard>

export const Default: Story = {
    args: {
        starterPrompts: [
            { prompt: 'What can you help me with?' },
            { prompt: 'Tell me about your capabilities' },
            { prompt: 'How do I get started?' }
        ]
    }
}

export const SinglePrompt: Story = {
    args: {
        starterPrompts: [{ prompt: 'Start a conversation' }]
    }
}

export const ManyPrompts: Story = {
    args: {
        starterPrompts: [
            { prompt: 'Summarize this document' },
            { prompt: 'Translate to Spanish' },
            { prompt: 'Extract key points' },
            { prompt: 'Generate a report' },
            { prompt: 'Find similar documents' },
            { prompt: 'Create an outline' }
        ]
    }
}

export const LongPrompts: Story = {
    args: {
        starterPrompts: [
            { prompt: 'Can you help me understand how RAG pipelines work in detail?' },
            { prompt: 'What are the best practices for prompt engineering?' },
            { prompt: 'How do I integrate this with my existing application?' }
        ]
    }
}

export const GridLayout: Story = {
    args: {
        isGrid: true,
        starterPrompts: [
            { prompt: 'Ask a question' },
            { prompt: 'Get help' },
            { prompt: 'Learn more' },
            { prompt: 'See examples' }
        ]
    },
    decorators: [
        (Story) => (
            <div style={{ width: '600px' }}>
                <Story />
            </div>
        )
    ]
}

export const ChatbotExample: Story = {
    args: {
        starterPrompts: [
            { prompt: 'What is Flowise?' },
            { prompt: 'How do I create a chatflow?' },
            { prompt: 'Show me available integrations' },
            { prompt: 'Help me build an AI agent' }
        ]
    }
}
