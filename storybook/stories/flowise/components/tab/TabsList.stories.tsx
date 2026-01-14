import type { Meta, StoryObj } from '@storybook/react'
import { TabsList } from '@/ui-component/tabs/TabsList'
import { Tab } from '@/ui-component/tabs/Tab'
import { Tabs } from '@mui/base/Tabs'
import { Box } from '@mui/material'

const meta: Meta<typeof TabsList> = {
    title: 'Flowise/Components/Tab/TabsList',
    component: TabsList,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'A styled container for Tab components. Blue background (customizable), rounded corners, centered flex layout with shadow.'
            }
        }
    },
    argTypes: {
        sx: {
            description: 'Style overrides including backgroundColor'
        }
    }
}

export default meta
type Story = StoryObj<typeof TabsList>

export const Default: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList>
                    <Tab value={0}>Documents</Tab>
                    <Tab value={1}>Vectors</Tab>
                    <Tab value={2}>Settings</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const TwoTabs: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ minWidth: 300 }}>
                    <Tab value={0}>Input</Tab>
                    <Tab value={1}>Output</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const WideTabs: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ minWidth: 600 }}>
                    <Tab value={0}>Chatflows</Tab>
                    <Tab value={1}>Agentflows</Tab>
                    <Tab value={2}>Tools</Tab>
                    <Tab value={3}>Assistants</Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const CustomBackgroundPurple: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ backgroundColor: '#7c3aed' }}>
                    <Tab value={0} sx={{ backgroundColor: '#7c3aed' }}>
                        Analytics
                    </Tab>
                    <Tab value={1} sx={{ backgroundColor: '#7c3aed' }}>
                        Reports
                    </Tab>
                    <Tab value={2} sx={{ backgroundColor: '#7c3aed' }}>
                        Export
                    </Tab>
                </TabsList>
            </Tabs>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'TabsList with purple background color'
            }
        }
    }
}

export const CustomBackgroundTeal: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={1}>
                <TabsList sx={{ backgroundColor: '#0d9488' }}>
                    <Tab value={0} sx={{ backgroundColor: '#0d9488' }}>
                        Preview
                    </Tab>
                    <Tab value={1} sx={{ backgroundColor: '#0d9488' }}>
                        Code
                    </Tab>
                    <Tab value={2} sx={{ backgroundColor: '#0d9488' }}>
                        JSON
                    </Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const CustomBackgroundOrange: Story = {
    decorators: [
        () => (
            <Tabs defaultValue={0}>
                <TabsList sx={{ backgroundColor: '#ea580c' }}>
                    <Tab value={0} sx={{ backgroundColor: '#ea580c' }}>
                        Active
                    </Tab>
                    <Tab value={1} sx={{ backgroundColor: '#ea580c' }}>
                        Pending
                    </Tab>
                    <Tab value={2} sx={{ backgroundColor: '#ea580c' }}>
                        Completed
                    </Tab>
                </TabsList>
            </Tabs>
        )
    ]
}

export const MultipleLists: Story = {
    decorators: [
        () => (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Tabs defaultValue={0}>
                    <TabsList sx={{ minWidth: 350 }}>
                        <Tab value={0}>Primary</Tab>
                        <Tab value={1}>Secondary</Tab>
                    </TabsList>
                </Tabs>
                <Tabs defaultValue={1}>
                    <TabsList sx={{ backgroundColor: '#dc2626', minWidth: 350 }}>
                        <Tab value={0} sx={{ backgroundColor: '#dc2626' }}>
                            Error
                        </Tab>
                        <Tab value={1} sx={{ backgroundColor: '#dc2626' }}>
                            Warning
                        </Tab>
                    </TabsList>
                </Tabs>
                <Tabs defaultValue={0}>
                    <TabsList sx={{ backgroundColor: '#16a34a', minWidth: 350 }}>
                        <Tab value={0} sx={{ backgroundColor: '#16a34a' }}>
                            Success
                        </Tab>
                        <Tab value={1} sx={{ backgroundColor: '#16a34a' }}>
                            Info
                        </Tab>
                    </TabsList>
                </Tabs>
            </Box>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'Multiple TabsLists with different color themes'
            }
        }
    }
}
