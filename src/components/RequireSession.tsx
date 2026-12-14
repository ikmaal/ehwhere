import { Navigate, Outlet } from 'react-router-dom'
import { AppLoadingSplash } from './AppLoadingSplash'
import { useAuth } from '../contexts/AuthContext'

export function RequireSession() {
  const { user, loading, isConfigured } = useAuth()

  if (loading) {
    return <AppLoadingSplash />
  }

  if (isConfigured && !user) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}