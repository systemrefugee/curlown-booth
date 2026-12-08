import React from 'react'
import ReactDOM from 'react-dom/client'
// the iPad demo's stylesheet: its colours, type, spacing and shapes, and its kiosk rules (no zoom, no selection)
import '../ipad/ipad.css'
import { blockZoom } from '../ipad/kiosk.ts'
import { BoothApp } from './BoothApp'

blockZoom(document)
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BoothApp />
  </React.StrictMode>,
)
