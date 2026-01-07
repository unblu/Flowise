import type { Meta, StoryObj } from '@storybook/react'
import { TableViewOnly } from '@/ui-component/table/Table'
import { Box } from '@mui/material'

const meta: Meta<typeof TableViewOnly> = {
    title: 'Flowise/Components/Table/TableViewOnly',
    component: TableViewOnly,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Read-only MUI Table component for displaying data. Handles special rendering for enabled (Chip), type with schema (Tooltip), and object values (JSON stringify).'
            }
        }
    },
    argTypes: {
        columns: {
            description: 'Array of column names'
        },
        rows: {
            description: 'Array of row data objects'
        },
        sx: {
            description: 'Additional styles for the table'
        }
    },
    decorators: [
        (Story) => (
            <Box sx={{ maxWidth: 900 }}>
                <Story />
            </Box>
        )
    ]
}

export default meta
type Story = StoryObj<typeof TableViewOnly>

export const Default: Story = {
    args: {
        columns: ['name', 'type', 'value'],
        rows: [
            { id: '1', name: 'MODEL_NAME', type: 'string', value: 'gpt-4' },
            { id: '2', name: 'TEMPERATURE', type: 'number', value: '0.7' },
            { id: '3', name: 'MAX_TOKENS', type: 'number', value: '2000' }
        ]
    }
}

export const WithEnabledColumn: Story = {
    args: {
        columns: ['name', 'type', 'enabled'],
        rows: [
            { id: '1', name: 'API_KEY', type: 'credential', enabled: false },
            { id: '2', name: 'MODEL', type: 'string', enabled: true },
            { id: '3', name: 'TEMPERATURE', type: 'number', enabled: true },
            { id: '4', name: 'SECRET_TOKEN', type: 'credential', enabled: false }
        ]
    },
    parameters: {
        docs: {
            description: {
                story: 'Enabled column renders as Chip with different colors'
            }
        }
    }
}

export const WithSchema: Story = {
    args: {
        columns: ['name', 'type', 'description'],
        rows: [
            {
                id: '1',
                name: 'user',
                type: 'object',
                description: 'User data object',
                schema: { name: 'string', age: 'number', email: 'string' }
            },
            {
                id: '2',
                name: 'items',
                type: 'array',
                description: 'List of items',
                schema: [
                    { name: 'id', type: 'number' },
                    { name: 'title', type: 'string' },
                    { name: 'price', type: 'number' }
                ]
            }
        ]
    },
    parameters: {
        docs: {
            description: {
                story: 'Type column shows tooltip with schema when schema is present'
            }
        }
    }
}

export const Variables: Story = {
    args: {
        columns: ['name', 'type', 'value', 'enabled'],
        rows: [
            { id: '1', name: 'OPENAI_API_KEY', type: 'credential', value: '***', enabled: false },
            { id: '2', name: 'SYSTEM_PROMPT', type: 'string', value: 'You are a helpful assistant...', enabled: true },
            { id: '3', name: 'MAX_RETRIES', type: 'number', value: '3', enabled: true },
            { id: '4', name: 'DEBUG_MODE', type: 'boolean', value: 'false', enabled: false },
            { id: '5', name: 'ALLOWED_DOMAINS', type: 'array', value: '["example.com"]', enabled: true }
        ]
    }
}

export const APIEndpoints: Story = {
    args: {
        columns: ['method', 'path', 'description'],
        rows: [
            { id: '1', method: 'GET', path: '/api/v1/chatflows', description: 'List all chatflows' },
            { id: '2', method: 'POST', path: '/api/v1/chatflows', description: 'Create a new chatflow' },
            { id: '3', method: 'GET', path: '/api/v1/chatflows/:id', description: 'Get chatflow by ID' },
            { id: '4', method: 'PUT', path: '/api/v1/chatflows/:id', description: 'Update chatflow' },
            { id: '5', method: 'DELETE', path: '/api/v1/chatflows/:id', description: 'Delete chatflow' }
        ]
    }
}

export const NodeInputs: Story = {
    args: {
        columns: ['name', 'type', 'description', 'enabled'],
        rows: [
            { id: '1', name: 'model', type: 'options', description: 'LLM model to use', enabled: true },
            { id: '2', name: 'temperature', type: 'number', description: 'Creativity (0-1)', enabled: true },
            { id: '3', name: 'systemMessage', type: 'string', description: 'System prompt', enabled: true },
            { id: '4', name: 'credentials', type: 'credential', description: 'API credentials', enabled: false }
        ]
    }
}

export const EmptyTable: Story = {
    args: {
        columns: ['name', 'type', 'value'],
        rows: []
    }
}

export const SingleRow: Story = {
    args: {
        columns: ['property', 'value'],
        rows: [{ id: '1', property: 'Status', value: 'Active' }]
    }
}

export const ManyColumns: Story = {
    args: {
        columns: ['id', 'name', 'type', 'default', 'required', 'description'],
        rows: [
            { id: '1', name: 'query', type: 'string', default: '-', required: 'Yes', description: 'Search query' },
            { id: '2', name: 'limit', type: 'number', default: '10', required: 'No', description: 'Max results' },
            { id: '3', name: 'offset', type: 'number', default: '0', required: 'No', description: 'Start index' }
        ]
    }
}

export const WithObjectValues: Story = {
    args: {
        columns: ['name', 'config'],
        rows: [
            { id: '1', name: 'OpenAI', config: { model: 'gpt-4', temperature: 0.7 } },
            { id: '2', name: 'Anthropic', config: { model: 'claude-3', maxTokens: 4000 } }
        ]
    },
    parameters: {
        docs: {
            description: {
                story: 'Object values are JSON stringified for display'
            }
        }
    }
}
