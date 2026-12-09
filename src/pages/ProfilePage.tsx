import { Navigate } from 'react-router-dom'
import { ProfileAccountView } from '../components/ProfileAccountView'
import { useAuth } from '../contexts/AuthContext'

export function ProfilePage() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <main className="screen screen--profile-loading screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  return <ProfileAccountView />
}