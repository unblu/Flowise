import type { Meta, StoryObj } from '@storybook/react'
import { SwitchInput } from '@/ui-component/switch/Switch'
import { fn } from 'storybook/test'

const meta: Meta<typeof SwitchInput> = {
    title: 'Flowise/Components/Input/Switch',
    component: SwitchInput,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Toggle switch for boolean values. Similar to Checkbox but with a different visual style - a sliding toggle. Commonly used for on/off settings like streaming mode, debug mode, or feature flags.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Switch in off position. Click to toggle on.'
            }
        }
    }
}

export const On: Story = {
    args: {
        label: 'Enable notifications',
        value: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Switch in on position with primary color indicator.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        label: 'Disabled switch',
        value: false,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled switch cannot be toggled by the user.'
            }
        }
    }
}

export const DisabledOn: Story = {
    args: {
        label: 'Disabled and on',
        value: true,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled in the on position - shows the state but prevents changes.'
            }
        }
    }
}

export const NoLabel: Story = {
    args: {
        value: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Switch without a label. Useful when the context makes the purpose clear.'
            }
        }
    }
}

export const DarkMode: Story = {
    args: {
        label: 'Dark Mode',
        value: false
    },
    parameters: {
        docs: {
            description: {
                story: 'Example use case: Toggle dark mode theme setting.'
            }
        }
    }
}
