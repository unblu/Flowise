import type { Meta, StoryObj } from '@storybook/react'
import MainCard from '@/ui-component/cards/MainCard'
import { Button, Typography } from '@mui/material'

const meta: Meta<typeof MainCard> = {
    title: 'Flowise/Components/Card/MainCard',
    component: MainCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Primary card container for Flowise UI sections. Features transparent background, optional title with divider, secondary action slot, and configurable max width. Used as the main wrapper for dashboard sections, settings panels, and content areas.'
            }
        }
    },
    argTypes: {
        title: {
            description: 'Card title (string or ReactNode)',
            control: 'text'
        },
        darkTitle: {
            description: 'Use dark title variant (h3 typography)',
            control: 'boolean'
        },
        maxWidth: {
            description: 'Maximum width of the card',
            control: 'select',
            options: ['sm', 'md', 'full']
        },
        content: {
            description: 'Wrap children in CardContent',
            control: 'boolean'
        },
        boxShadow: {
            description: 'Enable hover shadow effect',
            control: 'boolean'
        },
        border: {
            description: 'Show border',
            control: 'boolean'
        }
    },
    args: {
        content: true,
        maxWidth: 'full',
        boxShadow: false,
        darkTitle: false
    }
}

export default meta
type Story = StoryObj<typeof MainCard>

export const Default: Story = {
    args: {
        children: (
            <Typography>
                This is the default MainCard with transparent background and content wrapped in CardContent.
            </Typography>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Basic card without title. Content is automatically wrapped in CardContent.'
            }
        }
    }
}

export const WithTitle: Story = {
    args: {
        title: 'Card Title',
        children: <Typography>Card content goes here. The title is displayed with a divider below.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Card with title header. A divider separates the title from content.'
            }
        }
    }
}

export const WithDarkTitle: Story = {
    args: {
        title: 'Dark Title',
        darkTitle: true,
        children: <Typography>This card uses the dark title variant with h3 typography.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Dark title variant uses h3 typography for more prominent headings.'
            }
        }
    }
}

export const WithSecondaryAction: Story = {
    args: {
        title: 'Card with Action',
        secondary: <Button size='small'>Action</Button>,
        children: <Typography>This card has an action button in the header.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Secondary action slot in the header for buttons, menus, or other controls.'
            }
        }
    }
}

export const SmallWidth: Story = {
    args: {
        title: 'Small Card',
        maxWidth: 'sm',
        children: <Typography>This card has a maximum width of 800px.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Small width constraint (800px max) for narrow content areas.'
            }
        }
    }
}

export const MediumWidth: Story = {
    args: {
        title: 'Medium Card',
        maxWidth: 'md',
        children: <Typography>This card has a maximum width of 960px.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Medium width constraint (960px max) for standard content.'
            }
        }
    }
}

export const WithHoverShadow: Story = {
    args: {
        title: 'Hover Shadow',
        boxShadow: true,
        children: <Typography>Hover over this card to see the shadow effect.</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Hover shadow effect adds depth and interactivity feedback.'
            }
        }
    }
}

export const WithoutContentWrapper: Story = {
    args: {
        title: 'No Content Wrapper',
        content: false,
        children: (
            <div style={{ padding: '16px' }}>
                <Typography>This content is not wrapped in CardContent, allowing custom padding.</Typography>
            </div>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Disable automatic CardContent wrapper for custom layouts like tables or grids.'
            }
        }
    }
}
