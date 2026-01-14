import type { Meta, StoryObj } from '@storybook/react'
import { StyledFab } from '@/ui-component/button/StyledFab'
import { IconPlus, IconEdit, IconTrash, IconSend } from '@tabler/icons-react'

const meta: Meta<typeof StyledFab> = {
    title: 'Flowise/Components/Button/StyledFab',
    component: StyledFab,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Floating Action Button (FAB) with Flowise theme styling. Circular button for primary actions that should be easily accessible. Supports icons and extended variant with text. Common uses: Add new item, send message, create chatflow.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Primary FAB with plus icon - common for "Add new" actions.'
            }
        }
    }
}

export const Secondary: Story = {
    args: {
        color: 'secondary',
        children: <IconEdit size={24} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Secondary FAB with edit icon for editing actions.'
            }
        }
    }
}

export const Error: Story = {
    args: {
        color: 'error',
        children: <IconTrash size={24} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Error/danger FAB with trash icon for delete actions.'
            }
        }
    }
}

export const Success: Story = {
    args: {
        color: 'success',
        children: <IconSend size={24} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Success FAB with send icon - great for submit/send actions.'
            }
        }
    }
}

export const Small: Story = {
    args: {
        color: 'primary',
        size: 'small',
        children: <IconPlus size={18} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Small FAB for compact spaces or secondary floating actions.'
            }
        }
    }
}

export const Large: Story = {
    args: {
        color: 'primary',
        size: 'large',
        children: <IconPlus size={32} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Large FAB for primary page actions that need high visibility.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        color: 'primary',
        disabled: true,
        children: <IconPlus size={24} />
    },
    parameters: {
        docs: {
            description: {
                story: 'Disabled FAB prevents interaction when action is not available.'
            }
        }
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
    },
    parameters: {
        docs: {
            description: {
                story: 'Extended variant includes text alongside the icon for clearer action description.'
            }
        }
    }
}
