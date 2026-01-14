import type { Meta, StoryObj } from '@storybook/react'
import Loader from '@/ui-component/loading/Loader'

const meta: Meta<typeof Loader> = {
    title: 'Flowise/Components/Loading/Loader',
    component: Loader,
    tags: ['autodocs'],
    parameters: {
        layout: 'fullscreen',
        docs: {
            description: {
                component:
                    'A full-width linear progress bar fixed at the top of the viewport. Used for page loading states. Has a high z-index (1301) to stay visible above all content.'
            }
        }
    }
}

export default meta
type Story = StoryObj<typeof Loader>

export const Default: Story = {
    parameters: {
        docs: {
            description: {
                story: 'The default loader appears as a thin animated progress bar at the top of the page.'
            }
        }
    }
}

export const WithContent: Story = {
    decorators: [
        (Story) => (
            <div style={{ minHeight: '300px', padding: '20px' }}>
                <Story />
                <h1>Page Content</h1>
                <p>The loader appears above all content at the top of the viewport.</p>
                <p>It indicates that the page is loading or processing data.</p>
            </div>
        )
    ]
}

export const InContainer: Story = {
    decorators: [
        (Story) => (
            <div
                style={{
                    position: 'relative',
                    height: '200px',
                    border: '1px solid #ccc',
                    borderRadius: '8px',
                    overflow: 'hidden'
                }}
            >
                <div style={{ position: 'absolute', top: 0, left: 0, width: '100%' }}>
                    <Story />
                </div>
                <div style={{ padding: '40px 20px' }}>
                    <p>Content below the loader</p>
                </div>
            </div>
        )
    ],
    parameters: {
        docs: {
            description: {
                story: 'The loader can also be used within a container by adjusting its positioning.'
            }
        }
    }
}
