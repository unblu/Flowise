import type { Meta, StoryObj } from '@storybook/react'
import { Dropdown } from '@/ui-component/dropdown/Dropdown'
import { fn } from 'storybook/test'

const meta: Meta<typeof Dropdown> = {
    title: 'Flowise/Components/Input/Dropdown',
    component: Dropdown,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded'
    },
    argTypes: {
        name: {
            description: 'Name identifier for the dropdown',
            control: 'text'
        },
        value: {
            description: 'Currently selected value',
            control: 'text'
        },
        options: {
            description: 'Array of options to display',
            control: 'object'
        },
        loading: {
            description: 'Show loading state',
            control: 'boolean'
        },
        disabled: {
            description: 'Disable the dropdown',
            control: 'boolean'
        },
        freeSolo: {
            description: 'Allow custom input values',
            control: 'boolean'
        },
        disableClearable: {
            description: 'Disable clear button',
            control: 'boolean'
        }
    },
    args: {
        onSelect: fn(),
        disabled: false,
        loading: false,
        freeSolo: false,
        disableClearable: false
    }
}

export default meta
type Story = StoryObj<typeof Dropdown>

const sampleOptions = [
    { name: 'option1', label: 'Option 1', description: 'First option' },
    { name: 'option2', label: 'Option 2', description: 'Second option' },
    { name: 'option3', label: 'Option 3', description: 'Third option' }
]

const modelOptions = [
    { name: 'gpt-4', label: 'GPT-4', description: 'Most capable model' },
    { name: 'gpt-3.5-turbo', label: 'GPT-3.5 Turbo', description: 'Fast and efficient' },
    { name: 'claude-3', label: 'Claude 3', description: 'Anthropic model' }
]

export const Default: Story = {
    args: {
        name: 'dropdown',
        options: sampleOptions,
        value: ''
    }
}

export const WithSelection: Story = {
    args: {
        name: 'dropdown-selected',
        options: sampleOptions,
        value: 'option1'
    }
}

export const ModelSelector: Story = {
    args: {
        name: 'model-selector',
        options: modelOptions,
        value: ''
    }
}

export const Loading: Story = {
    args: {
        name: 'dropdown-loading',
        options: [],
        loading: true,
        value: ''
    }
}

export const Disabled: Story = {
    args: {
        name: 'dropdown-disabled',
        options: sampleOptions,
        value: 'option1',
        disabled: true
    }
}

export const FreeSolo: Story = {
    args: {
        name: 'dropdown-freesolo',
        options: sampleOptions,
        freeSolo: true,
        value: ''
    }
}
