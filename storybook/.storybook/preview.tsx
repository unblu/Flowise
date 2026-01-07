import type { Preview } from '@storybook/react'
import { ThemeProvider } from '@mui/material/styles'
import CssBaseline from '@mui/material/CssBaseline'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import { theme } from '@/themes'

// Mock Redux Store für customization (Theme)
const mockStore = configureStore({
    reducer: {
        customization: () => ({ isDarkMode: false })
    }
})

const preview: Preview = {
    decorators: [
        (Story) => (
            <Provider store={mockStore}>
                <MemoryRouter>
                    <ThemeProvider theme={theme({ isDarkMode: false })}>
                        <CssBaseline />
                        <Story />
                    </ThemeProvider>
                </MemoryRouter>
            </Provider>
        )
    ],
    parameters: {
        backgrounds: {
            default: 'light',
            values: [
                { name: 'light', value: '#ffffff' },
                { name: 'dark', value: '#1a1a2e' }
            ]
        },
        controls: { expanded: true }
    }
}

export default preview
