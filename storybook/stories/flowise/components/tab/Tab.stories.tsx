import type { Meta, StoryObj } from '@storybook/react'
import { Tab } from '@/ui-component/tabs/Tab'
import { TabsList } from '@/ui-component/tabs/TabsList'
import { Tabs } from '@mui/base/Tabs'
import { Box } from '@mui/material'

const meta: Meta<typeof Tab> = {
    title: 'Flowise/Components/Tab/Tab',
    component: Tab,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A styled MUI Base Tab with custom colors and rounded pill shape. White text on transparent background, white background when selected.'
            }
        }
    },
    argTypes: {
        disabled: {
            description: 'Disable the tab',
            control: 'boolean'
        },
        children: {
            description: 'Tab label content',
            control: 'text'
        }
    }
}

export default meta
type Story = StoryObj<typeof Tab>

export const Default: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList>
                    <Tab value={0}>Tab One</Tab>
                    <Tab value={1}>Tab Two</Tab>
                    <Tab value={2}>Tab Three</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const SingleTab: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList>
                    <Tab value={0}>Single Tab</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const ManyTabs: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ minWidth: 600 }}>
                    <Tab value={0}>Overview</Tab>
                    <Tab value={1}>Settings</Tab>
                    <Tab value={2}>Variables</Tab>
                    <Tab value={3}>Credentials</Tab>
                    <Tab value={4}>Logs</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const WithDisabled: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList>
                    <Tab value={0}>Active</Tab>
                    <Tab value={1} disabled>
                        Disabled
                    </Tab>
                    <Tab value={2}>Another</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const SecondSelected: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={1}>
                <TabsList>
                    <Tab value={0}>First</Tab>
                    <Tab value={1}>Second (Selected)</Tab>
                    <Tab value={2}>Third</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const CustomColor: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ backgroundColor: '#9c27b0' }}>
                    <Tab value={0} sx={{ backgroundColor: '#9c27b0' }}>
                        Purple
                    </Tab>
                    <Tab value={1} sx={{ backgroundColor: '#9c27b0' }}>
                        Theme
                    </Tab>
                    <Tab value={2} sx={{ backgroundColor: '#9c27b0' }}>
                        Tabs
                    </Tab>
                </TabsList>
            </Tabs>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'Tabs with custom background color via sx prop'
            }
        }
    }
}

export const GreenTheme: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ backgroundColor: '#2e7d32' }}>
                    <Tab value={0} sx={{ backgroundColor: '#2e7d32' }}>
                        Success
                    </Tab>
                    <Tab value={1} sx={{ backgroundColor: '#2e7d32' }}>
                        Theme
                    </Tab>
                </TabsList>
            </Tabs>
        )
    ]
}
