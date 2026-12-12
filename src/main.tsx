import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { blockDeviceOrientationPermissionPrompt } from './utils/blockDeviceOrientationPermission'
import './index.css'
import App from './App.tsx'

blockDeviceOrientationPermissionPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
