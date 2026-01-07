import type { Meta, StoryObj } from '@storybook/react'
import DocumentStoreCard from '@/ui-component/cards/DocumentStoreCard'
import { fn } from 'storybook/test'

const meta: Meta<typeof DocumentStoreCard> = {
    title: 'Flowise/Components/Card/DocumentStoreCard',
    component: DocumentStoreCard,
    tags: ['autodocs'],
    parameters: {
        layout: 'centered',
        docs: {
            description: {
                component:
                    'Card displaying document store information including name, description, sync status, character/chunk counts, and usage. Shows different status badges (SYNC, SYNCING, UPSERTING, etc.) with color coding. Used in the Document Store listing view.'
            }
        }
    },
    decorators: [
        (Story) => (
            <div style={{ width: '320px' }}>
                <Story />
            </div>
        )
    ],
    argTypes: {
        data: {
            description: 'Document store data object'
        },
        images: {
            description: 'Array of loader image URLs'
        },
        onClick: {
            description: 'Click handler for the card'
        }
    },
    args: {
        onClick: fn()
    }
}

export default meta
type Story = StoryObj<typeof DocumentStoreCard>

export const Default: Story = {
    args: {
        data: {
            name: 'Knowledge Base',
            description: 'Company documentation and FAQs',
            status: 'SYNC',
            totalChars: 125000,
            totalChunks: 450,
            whereUsed: [{ id: '1' }, { id: '2' }]
        }
    }
}

export const Empty: Story = {
    args: {
        data: {
            name: 'New Document Store',
            description: 'No documents uploaded yet',
            status: 'EMPTY',
            totalChars: 0,
            totalChunks: 0,
            whereUsed: []
        }
    }
}

export const Syncing: Story = {
    args: {
        data: {
            name: 'Product Docs',
            description: 'Syncing documents from source...',
            status: 'SYNCING',
            totalChars: 50000,
            totalChunks: 180,
            whereUsed: [{ id: '1' }]
        }
    }
}

export const Upserting: Story = {
    args: {
        data: {
            name: 'API Documentation',
            description: 'Upserting vectors to database',
            status: 'UPSERTING',
            totalChars: 200000,
            totalChunks: 720,
            whereUsed: [{ id: '1' }, { id: '2' }, { id: '3' }]
        }
    }
}

export const Upserted: Story = {
    args: {
        data: {
            name: 'Training Materials',
            description: 'All vectors upserted successfully',
            status: 'UPSERTED',
            totalChars: 350000,
            totalChunks: 1250,
            whereUsed: [{ id: '1' }]
        }
    }
}

export const Stale: Story = {
    args: {
        data: {
            name: 'Old Documentation',
            description: 'Needs re-sync with source',
            status: 'STALE',
            totalChars: 75000,
            totalChunks: 280,
            whereUsed: []
        }
    }
}

export const New: Story = {
    args: {
        data: {
            name: 'Newly Created Store',
            description: 'Ready for document upload',
            status: 'NEW',
            totalChars: 0,
            totalChunks: 0,
            whereUsed: []
        }
    }
}

export const WithImages: Story = {
    args: {
        data: {
            name: 'Multi-Source Store',
            description: 'Documents from various loaders',
            status: 'SYNC',
            totalChars: 500000,
            totalChunks: 1800,
            whereUsed: [{ id: '1' }, { id: '2' }]
        },
        images: [
            'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico',
            'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico',
            'https://raw.githubusercontent.com/FlowiseAI/Flowise/main/packages/ui/public/favicon.ico'
        ]
    }
}

export const LargeNumbers: Story = {
    args: {
        data: {
            name: 'Enterprise Knowledge Base',
            description: 'Massive document collection with millions of characters',
            status: 'SYNC',
            totalChars: 15000000,
            totalChunks: 52000,
            whereUsed: Array(10)
                .fill(null)
                .map((_, i) => ({ id: String(i) }))
        }
    }
}

export const LongDescription: Story = {
    args: {
        data: {
            name: 'Research Papers Archive',
            description:
                'This document store contains academic research papers, conference proceedings, and technical white papers from various sources including IEEE, ACM, and arXiv.',
            status: 'SYNC',
            totalChars: 890000,
            totalChunks: 3200,
            whereUsed: [{ id: '1' }]
        }
    }
}
