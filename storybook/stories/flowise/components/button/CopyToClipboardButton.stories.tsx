import type { Meta, StoryObj } from '@storybook/react'
import CopyToClipboardButton from '@/ui-component/button/CopyToClipboardButton'
import { fn } from 'storybook/test'

const meta: Meta<typeof CopyToClipboardButton> = {
    title: 'Flowise/Components/Button/CopyToClipboardButton',
    component: CopyToClipboardButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Icon button for copying content to clipboard. Shows a copy icon and triggers an onClick callback. Supports disabled and loading states. Common uses: copy API keys, code snippets, or configuration values.'
            }
        }
    },
    argTypes: {
        isDisabled: {
            description: 'Disable the button',
            control: 'boolean'
        },
        isLoading: {
            description: 'Show loading state',
            control: 'boolean'
        }
    },
    args: {
        onClick: fn(),
        isDisabled: false,
        isLoading: false
    }
}

export default meta
type Story = StoryObj<typeof CopyToClipboardButton>

export const Default: Story = {
    args: {},
    parameters: {
        docs: {
            description: {
                story: 'Default copy button ready to use. Clicking triggers the onClick callback.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        isDisabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled state when copy action is not available.'
            }
        }
    }
}

export const Loading: Story = {
    args: {
        isLoading: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Loading state while copy operation is in progress.'
            }
        }
    }
}

export const InContext: Story = {
    decorators: [
        (Story) => (
            <div
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '12px',
                    backgroundColor: '#f5f5f5',
                    borderRadius: '8px'
                }}
            >
                <code style={{ fontFamily: 'monospace' }}>npm install flowise</code>
                <Story />
            </div>
        )
    ],
    args: {},
    parameters: {
        docs: {
            description: {
                story: 'Copy button used inline next to code or text content. Common pattern for copyable code snippets.'
            }
        }
    }
}
