import React from 'react'
import App from '@/App'
import { store } from '@/store'
import { createRoot } from 'react-dom/client'

// style + assets
import '@/assets/scss/style.scss'

// third party
import { BrowserRouter } from 'react-router-dom'
import { Provider } from 'react-redux'
import { SnackbarProvider } from 'notistack'
import ConfirmContextProvider from '@/store/context/ConfirmContextProvider'
import { ReactFlowContext } from '@/store/context/ReactFlowContext'
import { ConfigProvider } from '@/store/context/ConfigContext'
import { ErrorProvider } from '@/store/context/ErrorContext'

// iframe bridge
import { waitForInitialization, sendFinishedInitialization } from '@/iframeBridge'

// Wait for iframe initialization before starting the app
waitForInitialization()
    .then(() => {
        const container = document.getElementById('root')
        if (!container) {
            console.error('[App] Root element not found')
            return
        }
        const root = createRoot(container)

        root.render(
            <React.StrictMode>
                <Provider store={store}>
                    <BrowserRouter>
                        <SnackbarProvider>
                            <ConfigProvider>
                                <ErrorProvider>
                                    <ConfirmContextProvider>
                                        <ReactFlowContext>
                                            <App />
                                        </ReactFlowContext>
                                    </ConfirmContextProvider>
                                </ErrorProvider>
                            </ConfigProvider>
                        </SnackbarProvider>
                    </BrowserRouter>
                </Provider>
            </React.StrictMode>
        )

        // Signal to parent that initialization is complete
        sendFinishedInitialization()
    })
    .catch((error) => {
        console.error('[IframeBridge] Initialization failed:', error)
    })
