import type { Meta, StoryObj } from '@storybook/react'
import { CheckboxInput } from '@/ui-component/checkbox/Checkbox'
import { fn } from 'storybook/test'

const meta: Meta<typeof CheckboxInput> = {
    title: 'Flowise/Components/Input/Checkbox',
    component: CheckboxInput,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded'
    },
    argTypes: {
        label: {
            description: 'Label text displayed next to the checkbox',
            control: 'text'
        },
        value: {
            description: 'Current checked state',
            control: 'boolean'
        },
        disabled: {
            description: 'Whether the checkbox is disabled',
            control: 'boolean'
        }
    },
    args: {
        onChange: fn(),
        disabled: false
    }
}

export default meta
type Story = StoryObj<typeof CheckboxInput>

export const Unchecked: Story = {
    args: {
        label: 'Enable feature',
        value: false
    }
}

export const Checked: Story = {
    args: {
        label: 'Enable feature',
        value: true
    }
}

export const Disabled: Story = {
    args: {
        label: 'Disabled checkbox',
        value: false,
        disabled: true
    }
}

export const DisabledChecked: Story = {
    args: {
        label: 'Disabled and checked',
        value: true,
        disabled: true
    }
}

export const LongLabel: Story = {
    args: {
        label: 'I agree to the terms and conditions and privacy policy',
        value: false
    }
}
