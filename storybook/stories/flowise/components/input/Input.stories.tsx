import type { Meta, StoryObj } from '@storybook/react'
import { Input } from '@/ui-component/input/Input'
import { fn } from 'storybook/test'

const meta: Meta<typeof Input> = {
    title: 'Flowise/Components/Input/Input',
    component: Input,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Universal input component for Flowise node configuration. Supports text, password, number, and multiline input types. Renders based on `inputParam` configuration object which defines label, type, placeholder, and validation rules.'
            }
        }
    },
    argTypes: {
        inputParam: {
            description: 'Input parameter configuration object',
            control: 'object'
        },
        value: {
            description: 'Current value of the input',
            control: 'text'
        },
        disabled: {
            description: 'Whether the input is disabled',
            control: 'boolean'
        }
    },
    args: {
        onChange: fn(),
        disabled: false
    }
}

export default meta
type Story = StoryObj<typeof Input>

export const Text: Story = {
    args: {
        inputParam: {
            label: 'Text Input',
            name: 'textInput',
            type: 'string',
            placeholder: 'Enter text...'
        },
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'Basic single-line text input for general string values.'
            }
        }
    }
}

export const Password: Story = {
    args: {
        inputParam: {
            label: 'Password',
            name: 'password',
            type: 'password',
            placeholder: 'Enter password...'
        },
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'Password input with masked characters. Used for API keys and secrets in node configuration.'
            }
        }
    }
}

export const Number: Story = {
    args: {
        inputParam: {
            label: 'Number Input',
            name: 'numberInput',
            type: 'number',
            placeholder: '0',
            step: 1
        },
        value: 0
    },
    parameters: {
        docs: {
            description: {
                story: 'Numeric input with step controls. Common for temperature, max tokens, and other numeric parameters.'
            }
        }
    }
}

export const Multiline: Story = {
    args: {
        inputParam: {
            label: 'Multiline Text',
            name: 'multilineInput',
            type: 'string',
            placeholder: 'Enter multiple lines of text...',
            rows: 4
        },
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'Multi-line textarea for longer text content. The `rows` property controls the visible height.'
            }
        }
    }
}

export const WithValue: Story = {
    args: {
        inputParam: {
            label: 'Pre-filled Input',
            name: 'prefilledInput',
            type: 'string',
            placeholder: 'Enter text...'
        },
        value: 'Hello World'
    },
    parameters: {
        docs: {
            description: {
                story: 'Input with a pre-filled value, typically from saved node configuration.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        inputParam: {
            label: 'Disabled Input',
            name: 'disabledInput',
            type: 'string',
            placeholder: 'Cannot edit...'
        },
        value: 'Disabled value',
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled state prevents user interaction. Used when input depends on other node connections.'
            }
        }
    }
}
