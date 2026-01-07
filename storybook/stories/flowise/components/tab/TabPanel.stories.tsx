import type { Meta, StoryObj } from '@storybook/react'
import { TabPanel } from '@/ui-component/tabs/TabPanel'
import { Tab } from '@/ui-component/tabs/Tab'
import { TabsList } from '@/ui-component/tabs/TabsList'
import { Tabs } from '@mui/base/Tabs'
import { Box, Typography, TextField, Button } from '@mui/material'
import { useState } from 'react'

const meta: Meta<typeof TabPanel> = {
    title: 'Flowise/Components/Tab/TabPanel',
    component: TabPanel,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Content panel for tabs. Shows/hides based on value matching index. Proper ARIA attributes for accessibility.'
            }
        }
    },
    argTypes: {
        value: {
            description: 'Current active tab index',
            control: 'number'
        },
        index: {
            description: 'This panel\'s index',
            control: 'number'
        },
        children: {
            description: 'Panel content'
        }
    }
}

export default meta
type Story = StoryObj<typeof TabPanel>

export const Default: Story = {
    args: {
        value: 0,
        index: 0,
        children: (
            <Typography>
                This is the content of the first tab panel. It is visible when value equals index.
            </Typography>
        )
    }
}

export const Hidden: Story = {
    args: {
        value: 1,
        index: 0,
        children: <Typography>This panel is hidden because value (1) does not equal index (0).</Typography>
    },
    parameters: {
        docs: {
            description: {
                story: 'Panel content is hidden when value does not match index'
            }
        }
    }
}

export const FullExample: Story = {
    render: () => {
        const [value, setValue] = useState(0)

        return (
            <Box sx={{ width: 500 }}>
                <Tabs value={value} onChange={(_, newValue) => setValue(newValue as number)}>
                    <TabsList>
                        <Tab value={0}>Overview</Tab>
                        <Tab value={1}>Settings</Tab>
                        <Tab value={2}>Logs</Tab>
                    </TabsList>
                </Tabs>

                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: -1 }}>
                    <TabPanel value={value} index={0}>
                        <Typography variant='h6' gutterBottom>
                            Overview
                        </Typography>
                        <Typography variant='body2'>
                            This is the overview panel. It shows general information about the current item.
                        </Typography>
                    </TabPanel>

                    <TabPanel value={value} index={1}>
                        <Typography variant='h6' gutterBottom>
                            Settings
                        </Typography>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <TextField label='Name' size='small' defaultValue='My Chatflow' />
                            <TextField label='Description' size='small' multiline rows={2} />
                            <Button variant='contained' size='small' sx={{ alignSelf: 'flex-start' }}>
                                Save
                            </Button>
                        </Box>
                    </TabPanel>

                    <TabPanel value={value} index={2}>
                        <Typography variant='h6' gutterBottom>
                            Logs
                        </Typography>
                        <Box sx={{ bgcolor: 'grey.100', p: 1, borderRadius: 1, fontFamily: 'monospace', fontSize: '0.8rem' }}>
                            <div>[2024-01-15 10:30:15] INFO: Flow started</div>
                            <div>[2024-01-15 10:30:16] INFO: Processing input</div>
                            <div>[2024-01-15 10:30:18] INFO: Response generated</div>
                            <div>[2024-01-15 10:30:18] INFO: Flow completed</div>
                        </Box>
                    </TabPanel>
                </Box>
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Complete example with Tab, TabsList, and TabPanel working together'
            }
        }
    }
}

export const WithRichContent: Story = {
    render: () => {
        const [value, setValue] = useState(0)

        return (
            <Box sx={{ width: 450 }}>
                <Tabs value={value} onChange={(_, newValue) => setValue(newValue as number)}>
                    <TabsList>
                        <Tab value={0}>Input</Tab>
                        <Tab value={1}>Output</Tab>
                    </TabsList>
                </Tabs>

                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: -1 }}>
                    <TabPanel value={value} index={0}>
                        <Typography variant='subtitle2' gutterBottom>
                            Input Configuration
                        </Typography>
                        <TextField
                            fullWidth
                            multiline
                            rows={4}
                            placeholder='Enter your prompt here...'
                            size='small'
                        />
                    </TabPanel>

                    <TabPanel value={value} index={1}>
                        <Typography variant='subtitle2' gutterBottom>
                            Output Preview
                        </Typography>
                        <Box
                            sx={{
                                p: 2,
                                bgcolor: 'success.light',
                                borderRadius: 1,
                                minHeight: 100
                            }}
                        >
                            <Typography variant='body2'>
                                AI-generated response will appear here after processing the input.
                            </Typography>
                        </Box>
                    </TabPanel>
                </Box>
            </Box>
        )
    }
}

export const ManyPanels: Story = {
    render: () => {
        const [value, setValue] = useState(0)
        const tabs = ['General', 'API', 'Security', 'Advanced', 'About']

        return (
            <Box sx={{ width: 550 }}>
                <Tabs value={value} onChange={(_, newValue) => setValue(newValue as number)}>
                    <TabsList sx={{ minWidth: 550 }}>
                        {tabs.map((tab, index) => (
                            <Tab key={tab} value={index}>
                                {tab}
                            </Tab>
                        ))}
                    </TabsList>
                </Tabs>

                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, mt: -1, minHeight: 150 }}>
                    {tabs.map((tab, index) => (
                        <TabPanel key={tab} value={value} index={index}>
                            <Typography variant='h6' gutterBottom>
                                {tab} Settings
                            </Typography>
                            <Typography variant='body2' color='text.secondary'>
                                Configure {tab.toLowerCase()} settings for your application.
                            </Typography>
                        </TabPanel>
                    ))}
                </Box>
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Example with many tab panels'
            }
        }
    }
}
