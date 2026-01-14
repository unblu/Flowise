import type { Meta, StoryObj } from '@storybook/react'
import { DataGrid } from '@/ui-component/grid/DataGrid'
import { fn } from 'storybook/test'
import { Box, Typography } from '@mui/material'
import { GridColDef } from '@mui/x-data-grid'

const meta: Meta<typeof DataGrid> = {
    title: 'Flowise/Components/Grid/DataGrid',
    component: DataGrid,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Enhanced data grid with add/delete functionality. Extends MUI X DataGrid with styled borders, automatic row ID management, and an "Add Item" button. Changes are reported via onChange callback as JSON string.'
            }
        }
    },
    argTypes: {
        columns: {
            description: 'Column definitions (GridColDef[]). An "actions" column with delete button is automatically added.',
            control: 'object'
        },
        rows: {
            description: 'Initial row data array',
            control: 'object'
        },
        style: {
            description: 'Custom styles for the grid container',
            control: 'object'
        },
        disabled: {
            description: 'Disable editing and hide Add button',
            control: 'boolean'
        },
        hideFooter: {
            description: 'Hide pagination footer',
            control: 'boolean'
        },
        onChange: {
            description: 'Callback with JSON string when rows change'
        }
    },
    args: {
        onChange: fn()
    }
}

export default meta
type Story = StoryObj<typeof DataGrid>

const keyValueColumns: GridColDef[] = [
    { field: 'key', headerName: 'Key', width: 180, editable: true },
    { field: 'value', headerName: 'Value', width: 250, editable: true }
]

const keyValueRows = [
    { id: 1, key: 'Authorization', value: 'Bearer token...' },
    { id: 2, key: 'Content-Type', value: 'application/json' }
]

export const Default: Story = {
    args: {
        columns: keyValueColumns,
        rows: keyValueRows
    }
}

const headerColumns: GridColDef[] = [
    { field: 'header', headerName: 'Header Name', width: 200, editable: true },
    { field: 'value', headerName: 'Header Value', width: 300, editable: true }
]

const headerRows = [
    { id: 1, header: 'Authorization', value: 'Bearer sk-...' },
    { id: 2, header: 'X-Custom-Header', value: 'custom-value' },
    { id: 3, header: 'Accept', value: 'application/json' }
]

export const HTTPHeaders: Story = {
    args: {
        columns: headerColumns,
        rows: headerRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Editing HTTP headers for API requests. Click "Add Item" to add new headers, trash icon to delete.'
            }
        }
    }
}

export const Disabled: Story = {
    args: {
        columns: keyValueColumns,
        rows: keyValueRows,
        disabled: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Read-only mode - cells cannot be edited and Add button is hidden'
            }
        }
    }
}

export const HiddenFooter: Story = {
    args: {
        columns: keyValueColumns,
        rows: keyValueRows,
        hideFooter: true
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid without pagination footer'
            }
        }
    }
}

const envVarColumns: GridColDef[] = [
    { field: 'name', headerName: 'Variable Name', width: 200, editable: true },
    { field: 'value', headerName: 'Value', width: 250, editable: true },
    { field: 'description', headerName: 'Description', width: 200, editable: true }
]

const envVarRows = [
    { id: 1, name: 'OPENAI_API_KEY', value: 'sk-...', description: 'OpenAI API key' },
    { id: 2, name: 'PINECONE_API_KEY', value: 'pc-...', description: 'Pinecone vector DB key' }
]

export const EnvironmentVariables: Story = {
    args: {
        columns: envVarColumns,
        rows: envVarRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Managing environment variables with descriptions'
            }
        }
    }
}

const toolParamsColumns: GridColDef[] = [
    { field: 'name', headerName: 'Parameter', width: 150, editable: true },
    { field: 'type', headerName: 'Type', width: 100, editable: true },
    { field: 'required', headerName: 'Required', width: 100, editable: true },
    { field: 'description', headerName: 'Description', width: 250, editable: true }
]

const toolParamsRows = [
    { id: 1, name: 'query', type: 'string', required: 'true', description: 'Search query' },
    { id: 2, name: 'limit', type: 'number', required: 'false', description: 'Max results' }
]

export const ToolParameters: Story = {
    args: {
        columns: toolParamsColumns,
        rows: toolParamsRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Defining parameters for custom tools'
            }
        }
    }
}

export const EmptyGrid: Story = {
    args: {
        columns: keyValueColumns,
        rows: []
    },
    parameters: {
        docs: {
            description: {
                story: 'Empty grid - click "Add Item" to start adding rows'
            }
        }
    }
}

export const CustomStyle: Story = {
    args: {
        columns: keyValueColumns,
        rows: keyValueRows,
        style: { height: 300 }
    },
    parameters: {
        docs: {
            description: {
                story: 'Grid with custom height'
            }
        }
    }
}

const promptVarsColumns: GridColDef[] = [
    { field: 'variable', headerName: 'Variable', width: 150, editable: true },
    { field: 'value', headerName: 'Default Value', width: 200, editable: true },
    { field: 'example', headerName: 'Example', width: 200, editable: true }
]

const promptVarsRows = [
    { id: 1, variable: '{context}', value: '', example: 'The capital of France is Paris.' },
    { id: 2, variable: '{question}', value: '', example: 'What is the capital of France?' },
    { id: 3, variable: '{format}', value: 'markdown', example: 'json, markdown, plain' }
]

export const PromptVariables: Story = {
    args: {
        columns: promptVarsColumns,
        rows: promptVarsRows
    },
    parameters: {
        docs: {
            description: {
                story: 'Managing prompt template variables'
            }
        }
    }
}

export const SideBySideComparison: Story = {
    render: () => (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Editable Mode
                </Typography>
                <DataGrid columns={keyValueColumns} rows={keyValueRows} onChange={() => {}} />
            </Box>
            <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Disabled Mode (Read-only)
                </Typography>
                <DataGrid columns={keyValueColumns} rows={keyValueRows} disabled onChange={() => {}} />
            </Box>
        </Box>
    )
}
