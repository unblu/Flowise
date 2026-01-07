import type { Meta, StoryObj } from '@storybook/react'
import FollowUpPromptsCard from '@/ui-component/cards/FollowUpPromptsCard'
import { fn } from 'storybook/test'

const meta: Meta<typeof FollowUpPromptsCard> = {
    title: 'Flowise/Components/Card/FollowUpPromptsCard',
    component: FollowUpPromptsCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Shows contextual follow-up prompts after AI responses. Similar to StarterPromptsCard but appears after messages to suggest related questions or actions. Helps guide conversation flow and improve user engagement.'
            }
        }
    },
    argTypes: {
        followUpPrompts: {
            description: 'Array of follow-up prompt strings'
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
type Story = StoryObj<typeof FollowUpPromptsCard>

export const Default: Story = {
    args: {
        followUpPrompts: ['Tell me more', 'Show examples', 'Explain in detail']
    }
}

export const SinglePrompt: Story = {
    args: {
        followUpPrompts: ['Continue the conversation']
    }
}

export const ManyPrompts: Story = {
    args: {
        followUpPrompts: [
            'What else can you tell me?',
            'How does this work?',
            'Give me a step-by-step guide',
            'Show me the code',
            'Summarize this'
        ]
    }
}

export const ContextualFollowUps: Story = {
    args: {
        followUpPrompts: [
            'What are the prerequisites?',
            'How long does it take to set up?',
            'Are there any alternatives?',
            'What are the costs involved?'
        ]
    }
}

export const GridLayout: Story = {
    args: {
        isGrid: true,
        followUpPrompts: ['Learn more', 'See documentation', 'View examples', 'Get support']
    },
    decorators: [
        (Story) => (
            <div style={{ width: '600px' }}>
                <Story />
            </div>
        )
    ]
}

export const AfterRAGResponse: Story = {
    args: {
        followUpPrompts: [
            'What sources did you use?',
            'Can you elaborate on the second point?',
            'How accurate is this information?',
            'Find related topics'
        ]
    },
    parameters: {
        docs: {
            description: {
                story: 'Follow-up prompts shown after a RAG-based response'
            }
        }
    }
}
