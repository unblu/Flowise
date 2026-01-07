import type { Meta, StoryObj } from '@storybook/react'
import { CheckboxInput } from '@/ui-component/checkbox/Checkbox'
import { fn } from 'storybook/test'

const meta: Meta<typeof CheckboxInput> = {
    title: 'Flowise/Components/Input/Checkbox',
    component: CheckboxInput,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Boolean checkbox input with label. Used for toggling features on/off in node configuration, such as enabling streaming, verbose mode, or optional features.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Default unchecked state. Click to toggle the checkbox on.'
            }
        }
    }
}

export const Checked: Story = {
    args: {
        label: 'Enable feature',
        value: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Checked state indicates the feature is enabled.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        label: 'Disabled checkbox',
        value: false,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled checkbox cannot be toggled. Used when the option depends on other configuration.'
            }
        }
    }
}

export const DisabledChecked: Story = {
    args: {
        label: 'Disabled and checked',
        value: true,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled in checked state - shows the value but prevents changes.'
            }
        }
    }
}

export const LongLabel: Story = {
    args: {
        label: 'I agree to the terms and conditions and privacy policy',
        value: false
    },
    parameters: {
        docs: {
            description: {
                story: 'Checkbox with longer label text. Label wraps naturally beside the checkbox.'
            }
        }
    }
}
