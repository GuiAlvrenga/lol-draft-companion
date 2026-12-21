import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { OverlayApp } from './screens/OverlayScreen'
import './styles.css'

// A mesma página serve a janela principal e a janela do overlay (#overlay).
const isOverlay = window.location.hash === '#overlay'

createRoot(document.getElementById('root')!).render(<StrictMode>{isOverlay ? <OverlayApp /> : <App />}</StrictMode>)
