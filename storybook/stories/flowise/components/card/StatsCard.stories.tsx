import type { Meta, StoryObj } from '@storybook/react'
import StatsCard from '@/ui-component/cards/StatsCard'
import { Box } from '@mui/material'

const meta: Meta<typeof StatsCard> = {
    title: 'Flowise/Components/Card/StatsCard',
    component: StatsCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Compact card for displaying single statistics. Shows a title label and prominent stat value. Used in dashboards for metrics like total chatflows, messages, users, or success rates.'
            }
        }
    },
    decorators: [
        (Story) => (
            <div style={{ width: '200px' }}>
                <Story />
            </div>
        )
    ],
    argTypes: {
        title: {
            description: 'Title displayed above the stat value',
            control: 'text'
        },
        stat: {
            description: 'The statistic value to display',
            control: 'text'
        }
    }
}

export default meta
type Story = StoryObj<typeof StatsCard>

export const Default: Story = {
    args: {
        title: 'Total Users',
        stat: '1,234'
    }
}

export const Chatflows: Story = {
    args: {
        title: 'Active Chatflows',
        stat: '42'
    }
}

export const Messages: Story = {
    args: {
        title: 'Messages Today',
        stat: '15,678'
    }
}

export const Percentage: Story = {
    args: {
        title: 'Success Rate',
        stat: '98.5%'
    }
}

export const LargeNumber: Story = {
    args: {
        title: 'Total Requests',
        stat: '1,234,567'
    }
}

export const NumericValue: Story = {
    args: {
        title: 'Active Sessions',
        stat: 89
    }
}

export const MultipleCards: Story = {
    decorators: [
        () => (
            <Box sx={{ display: 'flex', gap: 2 }}>
                <div style={{ width: '150px' }}>
                    <StatsCard title='Chatflows' stat='24' />
                </div>
                <div style={{ width: '150px' }}>
                    <StatsCard title='Agents' stat='12' />
                </div>
                <div style={{ width: '150px' }}>
                    <StatsCard title='Tools' stat='38' />
                </div>
                <div style={{ width: '150px' }}>
                    <StatsCard title='Credentials' stat='8' />
                </div>
            </Box>
        )
    ]
}
