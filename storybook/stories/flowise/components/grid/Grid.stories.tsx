import type { Meta, StoryObj } from '@storybook/react'
import { Grid } from '@/ui-component/grid/Grid'
import { fn } from 'storybook/test'
import { Box, Typography } from '@mui/material'
import { GridColDef } from '@mui/x-data-grid'

const meta: Meta<typeof Grid> = {
    title: 'Flowise/Components/Grid/Grid',
    component: Grid,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Basic data grid component wrapping MUI X DataGrid. Supports inline cell editing with row update callbacks. Ideal for displaying and editing tabular data.'
            }
        }
    },
    argTypes: {
        columns: {
            description: 'Column definitions (GridColDef[])',
            control: 'object'
        },
        rows: {
            description: 'Row data array with id field',
            control: 'object'
        },
        style: {
            description: 'Custom styles for the grid container',
            control: 'object'
        },
        disabled: {
            description: 'Disable cell editing',
            control: 'boolean'
        },
        onRowUpdate: {
            description: 'Callback when a row is updated'
        }
    },
    args: {
        onRowUpdate: fn()
    }
}

export default meta
type Story = StoryObj<typeof Grid>

const basicColumns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'name', headerName: 'Name', width: 150, editable: true },
    { field: 'value', headerName: 'Value', width: 150, editable: true }
]

const basicRows = [
    { id: 1, name: 'API Key', value: 'sk-xxx...' },
    { id: 2, name: 'Model', value: 'gpt-4' },
    { id: 3, name: 'Temperature', value: '0.7' }
]

export const Default: Story = {
    args: {
        columns: basicColumns,
        rows: basicRows
    }
}

const variableColumns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'key', headerName: 'Variable Name', width: 180, editable: true },
    { field: 'value', headerName: 'Value', width: 200, editable: true },
    { field: 'type', headerName: 'Type', width: 100, editable: true }
]

const variableRows = [
    { id: 1, key: 'OPENAI_API_KEY', value: 'sk-...', type: 'secret' },
    { id: 2, key: 'DATABASE_URL', value: 'postgres://...', type: 'string' },
    { id: 3, key: 'MAX_TOKENS', value: '2000', type: 'number' },
    { id: 4, key: 'DEBUG_MODE', value: 'true', type: 'boolean' }
]

export const EnvironmentVariables: Story = {
    args: {
        columns: variableColumns,
        rows: variableRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid displaying environment variables with editable cells'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        columns: basicColumns,
        rows: basicRows,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid with editing disabled - cells are read-only'
            }
        }
    }
}

const nodeParamsColumns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 50 },
    { field: 'param', headerName: 'Parameter', width: 150 },
    { field: 'type', headerName: 'Type', width: 100 },
    { field: 'default', headerName: 'Default', width: 120, editable: true },
    { field: 'required', headerName: 'Required', width: 100 }
]

const nodeParamsRows = [
    { id: 1, param: 'model', type: 'string', default: 'gpt-4', required: 'Yes' },
    { id: 2, param: 'temperature', type: 'number', default: '0.7', required: 'No' },
    { id: 3, param: 'maxTokens', type: 'number', default: '2000', required: 'No' },
    { id: 4, param: 'streaming', type: 'boolean', default: 'true', required: 'No' }
]

export const NodeParameters: Story = {
    args: {
        columns: nodeParamsColumns,
        rows: nodeParamsRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Displaying node configuration parameters'
            }
        }
    }
}

export const CustomHeight: Story = {
    args: {
        columns: basicColumns,
        rows: basicRows,
        style: { height: 200 }
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid with custom height via style prop'
            }
        }
    }
}

const wideColumns: GridColDef[] = [
    { field: 'id', headerName: 'ID', width: 70 },
    { field: 'name', headerName: 'Name', width: 150, editable: true },
    { field: 'description', headerName: 'Description', width: 300, editable: true },
    { field: 'category', headerName: 'Category', width: 120, editable: true },
    { field: 'status', headerName: 'Status', width: 100 }
]

const wideRows = [
    { id: 1, name: 'OpenAI Chat', description: 'Chat model using OpenAI GPT', category: 'LLM', status: 'Active' },
    { id: 2, name: 'Pinecone', description: 'Vector store for embeddings', category: 'Vector Store', status: 'Active' },
    { id: 3, name: 'PDF Loader', description: 'Load and parse PDF documents', category: 'Document Loader', status: 'Beta' }
]

export const WideGrid: Story = {
    args: {
        columns: wideColumns,
        rows: wideRows,
        style: { width: '100%' }
    }
}

export const EmptyGrid: Story = {
    args: {
        columns: basicColumns,
        rows: []
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid with no data rows'
            }
        }
    }
}

export const MultipleGrids: Story = {
    render: () => (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Input Variables
                </Typography>
                <Grid
                    columns={[
                        { field: 'id', headerName: 'ID', width: 50 },
                        { field: 'name', headerName: 'Name', width: 150, editable: true },
                        { field: 'type', headerName: 'Type', width: 100 }
                    ]}
                    rows={[
                        { id: 1, name: 'question', type: 'string' },
                        { id: 2, name: 'context', type: 'string' }
                    ]}
                    onRowUpdate={() => {}}
                />
            </Box>
            <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Output Variables
                </Typography>
                <Grid
                    columns={[
                        { field: 'id', headerName: 'ID', width: 50 },
                        { field: 'name', headerName: 'Name', width: 150, editable: true },
                        { field: 'type', headerName: 'Type', width: 100 }
                    ]}
                    rows={[
                        { id: 1, name: 'response', type: 'string' },
                        { id: 2, name: 'sources', type: 'array' }
                    ]}
                    onRowUpdate={() => {}}
                />
            </Box>
        </Box>
    )
}
