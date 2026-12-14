import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { blockDeviceOrientationPermissionPrompt } from './utils/blockDeviceOrientationPermission'
import './index.css'
import App from './App.tsx'

blockDeviceOrientationPermissionPrompt()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
