import type { Meta, StoryObj } from '@storybook/react'
import Loadable from '@/ui-component/loading/Loadable'
import { lazy, Suspense } from 'react'
import { Box, Typography, Paper } from '@mui/material'

// Create a mock component that simulates lazy loading
const MockComponent = () => (
    <Paper sx={{ p: 3 }}>
        <Typography variant='h5' gutterBottom>
            Lazy Loaded Component
        </Typography>
        <Typography variant='body1'>This component was loaded lazily using the Loadable HOC.</Typography>
    </Paper>
)

// Create a lazy version that loads instantly for demo
const LazyMockComponent = lazy(() => Promise.resolve({ default: MockComponent }))

// Apply Loadable HOC
const LoadableComponent = Loadable(LazyMockComponent)

const meta: Meta<typeof Loadable> = {
    title: 'Flowise/Components/Loading/Loadable',
    tags: ['autodocs'],
    parameters: {
        layout: 'padded',
        docs: {
            description: {
                component:
                    'A Higher-Order Component (HOC) for lazy loading. Wraps components in React Suspense with a Loader fallback. Used for code-splitting routes and heavy components.'
            }
        }
    }
}

export default meta
type Story = StoryObj

export const Default: Story = {
    render: () => (
        <Box>
            <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                The component below is wrapped with the Loadable HOC:
            </Typography>
            <LoadableComponent />
        </Box>
    ),
    parameters: {
        docs: {
            description: {
                story: 'A component wrapped with Loadable will show a linear progress loader while the lazy component is being fetched.'
            }
        }
    }
}

export const WithDelay: Story = {
    render: () => {
        // Create a component that takes time to load
        const SlowComponent = () => (
            <Paper sx={{ p: 3, bgcolor: 'success.light' }}>
                <Typography variant='h6'>Slow Component Loaded!</Typography>
                <Typography variant='body2'>This component took 2 seconds to load.</Typography>
            </Paper>
        )

        // Simulate a slow-loading component
        const LazySlowComponent = lazy(
            () =>
                new Promise<{ default: React.ComponentType }>((resolve) => {
                    setTimeout(() => {
                        resolve({ default: SlowComponent })
                    }, 2000)
                })
        )

        const LoadableSlowComponent = Loadable(LazySlowComponent)

        return (
            <Box>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                    This component has a 2-second artificial delay. Watch for the loader:
                </Typography>
                <Suspense fallback={<Typography>Loading wrapper...</Typography>}>
                    <LoadableSlowComponent />
                </Suspense>
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Demonstrates the Loader appearing while a slow component is being fetched.'
            }
        }
    }
}

export const UsageExample: Story = {
    render: () => (
        <Box>
            <Typography variant='h6' gutterBottom>
                How to use Loadable
            </Typography>
            <Paper sx={{ p: 2, bgcolor: 'grey.100' }}>
                <pre style={{ margin: 0, fontSize: '12px', overflow: 'auto' }}>
                    {`// Import the HOC
import Loadable from '@/ui-component/loading/Loadable';
import { lazy } from 'react';

// Create a lazy-loaded component
const LazyDashboard = lazy(() => import('./Dashboard'));

// Wrap it with Loadable
const Dashboard = Loadable(LazyDashboard);

// Use it in your routes
<Route path="/dashboard" element={<Dashboard />} />`}
                </pre>
            </Paper>
            <Typography variant='body2' color='text.secondary' sx={{ mt: 2 }}>
                The Loadable HOC automatically shows a linear progress bar while the component is being loaded.
            </Typography>
        </Box>
    ),
    parameters: {
        docs: {
            description: {
                story: 'Code example showing how to use the Loadable HOC for route-based code splitting.'
            }
        }
    }
}

export const MultipleComponents: Story = {
    render: () => {
        const Component1 = () => (
            <Paper sx={{ p: 2, mb: 2 }}>
                <Typography>Component 1</Typography>
            </Paper>
        )
        const Component2 = () => (
            <Paper sx={{ p: 2, mb: 2 }}>
                <Typography>Component 2</Typography>
            </Paper>
        )
        const Component3 = () => (
            <Paper sx={{ p: 2 }}>
                <Typography>Component 3</Typography>
            </Paper>
        )

        const Lazy1 = lazy(() => Promise.resolve({ default: Component1 }))
        const Lazy2 = lazy(() => Promise.resolve({ default: Component2 }))
        const Lazy3 = lazy(() => Promise.resolve({ default: Component3 }))

        const Loadable1 = Loadable(Lazy1)
        const Loadable2 = Loadable(Lazy2)
        const Loadable3 = Loadable(Lazy3)

        return (
            <Box>
                <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>
                    Multiple components can be wrapped with Loadable independently:
                </Typography>
                <Loadable1 />
                <Loadable2 />
                <Loadable3 />
            </Box>
        )
    },
    parameters: {
        docs: {
            description: {
                story: 'Each component wrapped with Loadable has its own independent loading state.'
            }
        }
    }
}
