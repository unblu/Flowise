import type { Meta, StoryObj } from '@storybook/react'
import { TooltipWithParser } from '@/ui-component/tooltip/TooltipWithParser'
import { Box, Typography } from '@mui/material'

const meta: Meta<typeof TooltipWithParser> = {
    title: 'Flowise/Components/Tooltip/TooltipWithParser',
    component: TooltipWithParser,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A tooltip component that parses HTML content using html-react-parser. Displays an info icon that shows the parsed tooltip on hover.'
            }
        }
    },
    argTypes: {
        title: {
            description: 'HTML string to parse and display in the tooltip',
            control: 'text'
        },
        sx: {
            description: 'Additional styles for the info icon'
        }
    }
}

export default meta
type Story = StoryObj<typeof TooltipWithParser>

export const Default: Story = {
    args: {
        title: 'This is a simple tooltip'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>Hover over the icon</Typography>
                <Story />
            </Box>
        )
    ]
}

export const WithHTML: Story = {
    args: {
        title: '<strong>Bold text</strong> and <em>italic text</em>'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>HTML Content</Typography>
                <Story />
            </Box>
        )
    ]
}

export const WithList: Story = {
    args: {
        title: '<ul><li>First item</li><li>Second item</li><li>Third item</li></ul>'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>List Items</Typography>
                <Story />
            </Box>
        )
    ]
}

export const WithLink: Story = {
    args: {
        title: 'Visit <a href="https://flowiseai.com" target="_blank">Flowise</a> for more information'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>With Link</Typography>
                <Story />
            </Box>
        )
    ]
}

export const LongContent: Story = {
    args: {
        title: 'This is a longer tooltip that contains more detailed information about a feature or setting. It can span multiple lines and provide comprehensive guidance to the user.'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>Long Description</Typography>
                <Story />
            </Box>
        )
    ]
}

export const WithCodeSnippet: Story = {
    args: {
        title: 'Use the syntax: <code>{{variable_name}}</code> to reference variables'
    },
    decorators: [
        (Story) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography>Code Example</Typography>
                <Story />
            </Box>
        )
    ]
}

export const InFormContext: Story = {
    decorators: [
        () => (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Typography>Model Name</Typography>
                    <TooltipWithParser title='The name of the LLM model to use (e.g., <code>gpt-4</code>, <code>claude-3</code>)' />
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Typography>Temperature</Typography>
                    <TooltipWithParser title='Controls randomness: <strong>0</strong> = deterministic, <strong>1</strong> = creative' />
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Typography>Max Tokens</Typography>
                    <TooltipWithParser title='Maximum number of tokens in the response. Higher values allow longer responses but cost more.' />
                </Box>
            </Box>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'Multiple TooltipWithParser components used in a form context'
            }
        }
    }
}
