import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function RequireSession() {
  const { user, loading, isConfigured } = useAuth()

  if (loading) {
    return (
      <div className="phone">
        <main className="screen screen--profile-loading">
          <p className="profile-loading-text">Loading…</p>
        </main>
      </div>
    )
  }

  if (isConfigured && !user) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}