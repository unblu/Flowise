import type { Meta, StoryObj } from '@storybook/react'
import { SwitchInput } from '@/ui-component/switch/Switch'
import { fn } from 'storybook/test'

const meta: Meta<typeof SwitchInput> = {
    title: 'Flowise/Components/Input/Switch',
    component: SwitchInput,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded'
    },
    argTypes: {
        label: {
            description: 'Label text displayed next to the switch',
            control: 'text'
        },
        value: {
            description: 'Current toggle state',
            control: 'boolean'
        },
        disabled: {
            description: 'Whether the switch is disabled',
            control: 'boolean'
        }
    },
    args: {
        onChange: fn(),
        disabled: false
    }
}

export default meta
type Story = StoryObj<typeof SwitchInput>

export const Off: Story = {
    args: {
        label: 'Enable notifications',
        value: false
    }
}

export const On: Story = {
    args: {
        label: 'Enable notifications',
        value: true
    }
}

export const Disabled: Story = {
    args: {
        label: 'Disabled switch',
        value: false,
        disabled: true
    }
}

export const DisabledOn: Story = {
    args: {
        label: 'Disabled and on',
        value: true,
        disabled: true
    }
}

export const NoLabel: Story = {
    args: {
        value: true
    }
}

export const DarkMode: Story = {
    args: {
        label: 'Dark Mode',
        value: false
    }
}
