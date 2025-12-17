import { createStore, applyMiddleware } from 'redux'
import reducer from './reducer'
import { iframeBridgeMiddleware } from './middleware/iframeBridgeMiddleware'

// ==============================|| REDUX - MAIN STORE ||============================== //

const store = createStore(reducer, applyMiddleware(iframeBridgeMiddleware))
const persister = 'Free'

export { store, persister }
