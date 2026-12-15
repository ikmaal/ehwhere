import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function RequireSession() {
  const { user, isConfigured } = useAuth()

  if (isConfigured && !user) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}