import type { Meta, StoryObj } from '@storybook/react'
import MainCard from '@/ui-component/cards/MainCard'
import { Button, Typography } from '@mui/material'

const meta: Meta<typeof MainCard> = {
    title: 'Flowise/Components/Card/MainCard',
    component: MainCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded'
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
    }
}

export const WithTitle: Story = {
    args: {
        title: 'Card Title',
        children: <Typography>Card content goes here. The title is displayed with a divider below.</Typography>
    }
}

export const WithDarkTitle: Story = {
    args: {
        title: 'Dark Title',
        darkTitle: true,
        children: <Typography>This card uses the dark title variant with h3 typography.</Typography>
    }
}

export const WithSecondaryAction: Story = {
    args: {
        title: 'Card with Action',
        secondary: <Button size='small'>Action</Button>,
        children: <Typography>This card has an action button in the header.</Typography>
    }
}

export const SmallWidth: Story = {
    args: {
        title: 'Small Card',
        maxWidth: 'sm',
        children: <Typography>This card has a maximum width of 800px.</Typography>
    }
}

export const MediumWidth: Story = {
    args: {
        title: 'Medium Card',
        maxWidth: 'md',
        children: <Typography>This card has a maximum width of 960px.</Typography>
    }
}

export const WithHoverShadow: Story = {
    args: {
        title: 'Hover Shadow',
        boxShadow: true,
        children: <Typography>Hover over this card to see the shadow effect.</Typography>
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
    }
}
