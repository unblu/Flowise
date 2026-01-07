import type { Meta, StoryObj } from '@storybook/react'
import { Dropdown } from '@/ui-component/dropdown/Dropdown'
import { fn } from 'storybook/test'

const meta: Meta<typeof Dropdown> = {
    title: 'Flowise/Components/Input/Dropdown',
    component: Dropdown,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Autocomplete dropdown component built on MUI Autocomplete. Displays options with labels and descriptions. Supports loading state, free-form input (freeSolo), and clearable selection. Used for model selection, credential picking, and other single-choice configurations.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Empty dropdown ready for user selection. Click to open the options list.'
            }
        }
    }
}

export const WithSelection: Story = {
    args: {
        name: 'dropdown-selected',
        options: sampleOptions,
        value: 'option1'
    },
    parameters: {
        docs: {
            description: {
                story: 'Dropdown with a pre-selected value. The value corresponds to the option `name` property.'
            }
        }
    }
}

export const ModelSelector: Story = {
    args: {
        name: 'model-selector',
        options: modelOptions,
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'Real-world example: LLM model selector with model names and descriptions.'
            }
        }
    }
}

export const Loading: Story = {
    args: {
        name: 'dropdown-loading',
        options: [],
        loading: true,
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'Loading state shown while fetching options from the server (e.g., available credentials or models).'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        name: 'dropdown-disabled',
        options: sampleOptions,
        value: 'option1',
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled dropdown prevents user interaction. Used when selection depends on other configuration.'
            }
        }
    }
}

export const FreeSolo: Story = {
    args: {
        name: 'dropdown-freesolo',
        options: sampleOptions,
        freeSolo: true,
        value: ''
    },
    parameters: {
        docs: {
            description: {
                story: 'FreeSolo mode allows entering custom values not in the options list. Useful for custom model names or endpoints.'
            }
        }
    }
}
