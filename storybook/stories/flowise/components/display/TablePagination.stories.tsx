import type { Meta, StoryObj } from '@storybook/react'
import TablePagination from '@/ui-component/pagination/TablePagination'
import { fn } from 'storybook/test'
import { useState } from 'react'
import { Box, Typography, Paper } from '@mui/material'

const meta: Meta<typeof TablePagination> = {
    title: 'Flowise/Components/Display/TablePagination',
    component: TablePagination,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Pagination controls with items-per-page selector (12/24/48/100), current range display, and page navigation. Emits onChange with page number and limit.'
            }
        }
    },
    argTypes: {
        currentPage: {
            description: 'Current active page (1-indexed)',
            control: { type: 'number', min: 1 }
        },
        limit: {
            description: 'Items per page',
            control: 'select',
            options: [12, 24, 48, 100]
        },
        total: {
            description: 'Total number of items',
            control: { type: 'number', min: 0 }
        },
        onChange: {
            description: 'Callback when page or limit changes: (page, limit) => void'
        }
    },
    args: {
        onChange: fn()
    },
    decorators: [
        (Story) => (
            <Box sx={{ maxWidth: 800 }}>
                <Story />
            </Box>
        )
    ]
}

export default meta
type Story = StoryObj<typeof TablePagination>

export const Default: Story = {
    args: {
        currentPage: 1,
        limit: 12,
        total: 100
    }
}

export const SecondPage: Story = {
    args: {
        currentPage: 2,
        limit: 12,
        total: 100
    }
}

export const LastPage: Story = {
    args: {
        currentPage: 9,
        limit: 12,
        total: 100
    }
}

export const FewItems: Story = {
    args: {
        currentPage: 1,
        limit: 12,
        total: 5
    },
    parameters: {
        docs: {
            description: {
                story: 'When total items is less than items per page'
            }
        }
    }
}

export const ManyItems: Story = {
    args: {
        currentPage: 1,
        limit: 12,
        total: 1000
    }
}

export const LargeLimit: Story = {
    args: {
        currentPage: 1,
        limit: 100,
        total: 500
    }
}

export const EmptyResults: Story = {
    args: {
        currentPage: 1,
        limit: 12,
        total: 0
    },
    parameters: {
        docs: {
            description: {
                story: 'When there are no items to display'
            }
        }
    }
}

export const Interactive: Story = {
    render: () => {
        const [page, setPage] = useState(1)
        const [limit, setLimit] = useState(12)
        const total = 150

        const handleChange = (newPage: number, newLimit: number) => {
            setPage(newPage)
            setLimit(newLimit)
        }

        // Generate mock items for current page
        const startIndex = (page - 1) * limit
        const items = Array(Math.min(limit, total - startIndex))
            .fill(null)
            .map((_, i) => ({
                id: startIndex + i + 1,
                name: `Item ${startIndex + i + 1}`
            }))

        return (
            <Box>
                <Paper sx={{ p: 2, mb: 2 }}>
                    <Typography variant='subtitle2' gutterBottom>
                        Items on current page:
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        {items.map((item) => (
                            <Box
                                key={item.id}
                                sx={{
                                    px: 2,
                                    py: 1,
                                    bgcolor: 'grey.100',
                                    borderRadius: 1,
                                    fontSize: '0.875rem'
                                }}
                            >
                                {item.name}
                            </Box>
                        ))}
                    </Box>
                </Paper>
                <TablePagination currentPage={page} limit={limit} total={total} onChange={handleChange} />
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Interactive example showing pagination in action'
            }
        }
    }
}

export const WithTable: Story = {
    render: () => {
        const [page, setPage] = useState(1)
        const [limit, setLimit] = useState(12)
        const total = 50

        const handleChange = (newPage: number, newLimit: number) => {
            setPage(newPage)
            setLimit(newLimit)
        }

        const startIndex = (page - 1) * limit
        const rows = Array(Math.min(limit, total - startIndex))
            .fill(null)
            .map((_, i) => ({
                id: startIndex + i + 1,
                name: `Chatflow ${startIndex + i + 1}`,
                status: i % 3 === 0 ? 'Active' : 'Draft',
                created: '2024-01-15'
            }))

        return (
            <Box>
                <Paper sx={{ overflow: 'hidden' }}>
                    <Box
                        component='table'
                        sx={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            '& th, & td': {
                                p: 1.5,
                                textAlign: 'left',
                                borderBottom: '1px solid',
                                borderColor: 'divider'
                            },
                            '& th': {
                                bgcolor: 'grey.50',
                                fontWeight: 600
                            }
                        }}
                    >
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>Status</th>
                                <th>Created</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.id}>
                                    <td>{row.id}</td>
                                    <td>{row.name}</td>
                                    <td>{row.status}</td>
                                    <td>{row.created}</td>
                                </tr>
                            ))}
                        </tbody>
                    </Box>
                </Paper>
                <TablePagination currentPage={page} limit={limit} total={total} onChange={handleChange} />
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'TablePagination used with a data table'
            }
        }
    }
}

export const Chatflows: Story = {
    args: {
        currentPage: 1,
        limit: 24,
        total: 42
    },
    parameters: {
        docs: {
            description: {
                story: 'Typical usage for paginating chatflows list'
            }
        }
    }
}
