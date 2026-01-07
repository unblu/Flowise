import type { Meta, StoryObj } from '@storybook/react'
import { MultiDropdown } from '@/ui-component/dropdown/MultiDropdown'
import { fn } from 'storybook/test'

const meta: Meta<typeof MultiDropdown> = {
    title: 'Flowise/Components/Input/MultiDropdown',
    component: MultiDropdown,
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
            description: 'JSON string array of selected values',
            control: 'text'
        },
        options: {
            description: 'Array of options to display',
            control: 'object'
        },
        disabled: {
            description: 'Disable the dropdown',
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
        disableClearable: false
    }
}

export default meta
type Story = StoryObj<typeof MultiDropdown>

const tagOptions = [
    { name: 'tag1', label: 'Production', description: 'Production environment' },
    { name: 'tag2', label: 'Development', description: 'Development environment' },
    { name: 'tag3', label: 'Testing', description: 'Testing environment' },
    { name: 'tag4', label: 'Staging', description: 'Staging environment' }
]

const toolOptions = [
    { name: 'calculator', label: 'Calculator', description: 'Perform calculations' },
    { name: 'websearch', label: 'Web Search', description: 'Search the web' },
    { name: 'wikipedia', label: 'Wikipedia', description: 'Search Wikipedia' },
    { name: 'weather', label: 'Weather', description: 'Get weather information' }
]

export const Default: Story = {
    args: {
        name: 'multi-dropdown',
        options: tagOptions,
        value: ''
    }
}

export const WithSelections: Story = {
    args: {
        name: 'multi-dropdown-selected',
        options: tagOptions,
        value: JSON.stringify(['tag1', 'tag2'])
    }
}

export const ToolSelector: Story = {
    args: {
        name: 'tool-selector',
        options: toolOptions,
        value: ''
    }
}

export const AllSelected: Story = {
    args: {
        name: 'all-selected',
        options: tagOptions,
        value: JSON.stringify(['tag1', 'tag2', 'tag3', 'tag4'])
    }
}

export const Disabled: Story = {
    args: {
        name: 'multi-dropdown-disabled',
        options: tagOptions,
        value: JSON.stringify(['tag1']),
        disabled: true
    }
}
