import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ipad.css'
import { App } from './App.tsx'
import { blockZoom } from './kiosk.ts'
import { registerSW } from './sw-client.ts'

registerSW()
blockZoom(document)
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
