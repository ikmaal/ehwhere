import { Loader2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { InboxMessageCard } from '../components/InboxMessageCard'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import { useSeason1WinnerUserId } from '../hooks/useSeason1WinnerUserId'
import { isGuestUser } from '../utils/auth'
import { getInboxMessageForUser } from '../utils/inboxMessages'

export function InboxMessageDetailPage() {
  const navigate = useNavigate()
  const { messageId } = useParams<{ messageId: string }>()
  const { user, loading } = useAuth()
  const { winnerUserId, loading: winnerLoading } = useSeason1WinnerUserId()
  const message =
    user && messageId ? getInboxMessageForUser(user, messageId, winnerUserId) : null

  if (loading || winnerLoading) {
    return (
      <main className="screen screen--profile-inbox screen--profile-inbox-loading screen--with-nav">
        <p className="profile-loading-text">
          <Loader2 size={22} className="feedback-inbox-loading__icon" aria-hidden />
          Loading…
        </p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  if (isGuestUser(user) || !message) {
    return <Navigate to="/profile/inbox" replace />
  }

  return (
    <main className="screen screen--profile-inbox screen--with-nav">
      <SettingsSubheader
        title=""
        backLabel="Back to inbox"
        onBack={() => navigate('/profile/inbox')}
      />

      <div className="inbox-body inbox-body--message-detail">
        <InboxMessageCard message={message} />
      </div>
    </main>
  )
}