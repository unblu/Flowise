import type { Meta, StoryObj } from '@storybook/react'
import { StyledButton } from '@/ui-component/button/StyledButton'

const meta: Meta<typeof StyledButton> = {
    title: 'Flowise/Components/Button/StyledButton',
    component: StyledButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Themed button component extending MUI Button with Flowise styling. Always displays white text on the theme color background with a subtle hover darkening effect. Use for primary actions throughout the application.'
            }
        }
    },
    argTypes: {
        color: {
            description: 'Button color variant from theme palette',
            control: 'select',
            options: ['primary', 'secondary', 'error', 'warning', 'info', 'success']
        },
        variant: {
            description: 'MUI Button variant',
            control: 'select',
            options: ['contained', 'outlined', 'text']
        },
        size: {
            description: 'Button size',
            control: 'select',
            options: ['small', 'medium', 'large']
        },
        disabled: {
            description: 'Disable the button',
            control: 'boolean'
        },
        children: {
            description: 'Button text content',
            control: 'text'
        }
    },
    args: {
        children: 'Button',
        variant: 'contained',
        size: 'medium',
        disabled: false
    }
}

export default meta
type Story = StoryObj<typeof StyledButton>

export const Primary: Story = {
    args: {
        children: 'Primary Button',
        color: 'primary'
    },
    parameters: {
        docs: {
            description: {
                story: 'Primary color button - the default action style for important actions.'
            }
        }
    }
}

export const Secondary: Story = {
    args: {
        children: 'Secondary Button',
        color: 'secondary'
    },
    parameters: {
        docs: {
            description: {
                story: 'Secondary color for less prominent actions.'
            }
        }
    }
}

export const Error: Story = {
    args: {
        children: 'Error Button',
        color: 'error'
    },
    parameters: {
        docs: {
            description: {
                story: 'Error/danger color for destructive actions like delete.'
            }
        }
    }
}

export const Warning: Story = {
    args: {
        children: 'Warning Button',
        color: 'warning'
    },
    parameters: {
        docs: {
            description: {
                story: 'Warning color for actions that need user attention.'
            }
        }
    }
}

export const Info: Story = {
    args: {
        children: 'Info Button',
        color: 'info'
    },
    parameters: {
        docs: {
            description: {
                story: 'Info color for informational or neutral actions.'
            }
        }
    }
}

export const Success: Story = {
    args: {
        children: 'Success Button',
        color: 'success'
    },
    parameters: {
        docs: {
            description: {
                story: 'Success color for positive confirmations like save or complete.'
            }
        }
    }
}

export const Small: Story = {
    args: {
        children: 'Small Button',
        color: 'primary',
        size: 'small'
    },
    parameters: {
        docs: {
            description: {
                story: 'Small size for compact UI areas or inline actions.'
            }
        }
    }
}

export const Large: Story = {
    args: {
        children: 'Large Button',
        color: 'primary',
        size: 'large'
    },
    parameters: {
        docs: {
            description: {
                story: 'Large size for prominent call-to-action buttons.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        children: 'Disabled Button',
        color: 'primary',
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled state prevents interaction and shows muted styling.'
            }
        }
    }
}
