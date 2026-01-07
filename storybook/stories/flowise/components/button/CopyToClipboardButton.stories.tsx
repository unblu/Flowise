import type { Meta, StoryObj } from '@storybook/react'
import CopyToClipboardButton from '@/ui-component/button/CopyToClipboardButton'
import { fn } from 'storybook/test'

const meta: Meta<typeof CopyToClipboardButton> = {
    title: 'Flowise/Components/Button/CopyToClipboardButton',
    component: CopyToClipboardButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered'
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
    args: {}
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
    args: {}
}
