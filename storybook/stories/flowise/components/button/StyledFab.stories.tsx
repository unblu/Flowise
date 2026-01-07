import type { Meta, StoryObj } from '@storybook/react'
import { StyledFab } from '@/ui-component/button/StyledFab'
import { IconPlus, IconEdit, IconTrash, IconSend } from '@tabler/icons-react'

const meta: Meta<typeof StyledFab> = {
    title: 'Flowise/Components/Button/StyledFab',
    component: StyledFab,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered'
    },
    argTypes: {
        color: {
            description: 'FAB color variant from theme palette',
            control: 'select',
            options: ['primary', 'secondary', 'error', 'warning', 'info', 'success']
        },
        size: {
            description: 'FAB size',
            control: 'select',
            options: ['small', 'medium', 'large']
        },
        disabled: {
            description: 'Disable the FAB',
            control: 'boolean'
        }
    },
    args: {
        size: 'medium',
        disabled: false
    }
}

export default meta
type Story = StoryObj<typeof StyledFab>

export const Primary: Story = {
    args: {
        color: 'primary',
        children: <IconPlus size={24} />
    }
}

export const Secondary: Story = {
    args: {
        color: 'secondary',
        children: <IconEdit size={24} />
    }
}

export const Error: Story = {
    args: {
        color: 'error',
        children: <IconTrash size={24} />
    }
}

export const Success: Story = {
    args: {
        color: 'success',
        children: <IconSend size={24} />
    }
}

export const Small: Story = {
    args: {
        color: 'primary',
        size: 'small',
        children: <IconPlus size={18} />
    }
}

export const Large: Story = {
    args: {
        color: 'primary',
        size: 'large',
        children: <IconPlus size={32} />
    }
}

export const Disabled: Story = {
    args: {
        color: 'primary',
        disabled: true,
        children: <IconPlus size={24} />
    }
}

export const Extended: Story = {
    args: {
        color: 'primary',
        variant: 'extended',
        children: (
            <>
                <IconPlus size={20} style={{ marginRight: 8 }} />
                Add New
            </>
        )
    }
}
