import type { Meta, StoryObj } from '@storybook/react'
import { StyledButton, StyledToggleButton } from '@/ui-component/button/StyledButton'

const meta: Meta<typeof StyledButton> = {
    title: 'Flowise/Components/Button/StyledButton',
    component: StyledButton,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered'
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
    }
}

export const Secondary: Story = {
    args: {
        children: 'Secondary Button',
        color: 'secondary'
    }
}

export const Error: Story = {
    args: {
        children: 'Error Button',
        color: 'error'
    }
}

export const Warning: Story = {
    args: {
        children: 'Warning Button',
        color: 'warning'
    }
}

export const Info: Story = {
    args: {
        children: 'Info Button',
        color: 'info'
    }
}

export const Success: Story = {
    args: {
        children: 'Success Button',
        color: 'success'
    }
}

export const Small: Story = {
    args: {
        children: 'Small Button',
        color: 'primary',
        size: 'small'
    }
}

export const Large: Story = {
    args: {
        children: 'Large Button',
        color: 'primary',
        size: 'large'
    }
}

export const Disabled: Story = {
    args: {
        children: 'Disabled Button',
        color: 'primary',
        disabled: true
    }
}
