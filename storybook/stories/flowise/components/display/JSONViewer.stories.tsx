import type { Meta, StoryObj } from '@storybook/react'
import { JSONViewer } from '@/ui-component/json/JsonViewer'
import { Box } from '@mui/material'

const meta: Meta<typeof JSONViewer> = {
    title: 'Flowise/Components/Display/JSONViewer',
    component: JSONViewer,
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'Read-only JSON display with syntax highlighting. Parses JSON and renders with color-coded tokens (strings green, numbers orange, booleans blue, keys red). Configurable max height with scroll.'
            }
        }
    },
    argTypes: {
        data: {
            description: 'JSON object to display'
        },
        maxHeight: {
            description: 'Maximum height before scrolling',
            control: 'text'
        }
    },
    decorators: [
        (Story) => (
            <Box sx={{ maxWidth: 600 }}>
                <Story />
            </Box>
        )
    ]
}

export default meta
type Story = StoryObj<typeof JSONViewer>

export const Default: Story = {
    args: {
        data: {
            name: 'John Doe',
            age: 30,
            active: true,
            email: 'john@example.com'
        }
    }
}

export const ChatflowConfig: Story = {
    args: {
        data: {
            id: 'chatflow-abc123',
            name: 'Customer Support Bot',
            deployed: true,
            createdAt: '2024-01-15T10:30:00Z',
            settings: {
                model: 'gpt-4',
                temperature: 0.7,
                maxTokens: 2000,
                streaming: true
            },
            nodes: ['ChatOpenAI', 'VectorStore', 'Retriever']
        }
    }
}

export const NestedObject: Story = {
    args: {
        data: {
            user: {
                profile: {
                    firstName: 'Jane',
                    lastName: 'Smith',
                    avatar: 'https://example.com/avatar.jpg'
                },
                settings: {
                    theme: 'dark',
                    notifications: {
                        email: true,
                        push: false,
                        sms: false
                    }
                }
            },
            metadata: {
                version: '1.0.0',
                lastUpdated: '2024-01-20'
            }
        }
    }
}

export const WithArray: Story = {
    args: {
        data: {
            chatflows: [
                { id: 1, name: 'Support Bot', status: 'active' },
                { id: 2, name: 'Sales Assistant', status: 'active' },
                { id: 3, name: 'FAQ Bot', status: 'inactive' }
            ],
            total: 3
        }
    }
}

export const WithNullValues: Story = {
    args: {
        data: {
            required: 'value',
            optional: null,
            empty: '',
            zero: 0,
            falsy: false
        }
    }
}

export const APIResponse: Story = {
    args: {
        data: {
            success: true,
            statusCode: 200,
            data: {
                prediction: 'Based on the context provided, the answer is...',
                sources: [
                    { document: 'doc1.pdf', page: 5, relevance: 0.92 },
                    { document: 'doc2.pdf', page: 12, relevance: 0.87 }
                ],
                tokens: {
                    prompt: 450,
                    completion: 230,
                    total: 680
                }
            },
            timestamp: '2024-01-20T14:30:00Z'
        }
    }
}

export const LargeObject: Story = {
    args: {
        maxHeight: '300px',
        data: {
            flows: Array(10)
                .fill(null)
                .map((_, i) => ({
                    id: `flow-${i + 1}`,
                    name: `Flow ${i + 1}`,
                    description: `Description for flow ${i + 1}`,
                    nodes: ['Node1', 'Node2', 'Node3'],
                    edges: [
                        { source: 'Node1', target: 'Node2' },
                        { source: 'Node2', target: 'Node3' }
                    ],
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                }))
        }
    },
    parameters: {
        docs: {
            description: {
                story: 'Large JSON with scroll enabled via maxHeight'
            }
        }
    }
}

export const SimpleValues: Story = {
    args: {
        data: {
            string: 'Hello World',
            number: 42,
            float: 3.14159,
            boolean: true,
            null: null,
            array: [1, 2, 3],
            nested: { key: 'value' }
        }
    },
    parameters: {
        docs: {
            description: {
                story: 'Demonstrates syntax highlighting for different value types'
            }
        }
    }
}

export const EmptyObject: Story = {
    args: {
        data: {}
    }
}

export const EmptyArray: Story = {
    args: {
        data: {
            items: []
        }
    }
}
