import { useMemo, useState } from 'react'
import { ChevronRight, Gift, Loader2, Mail, Ticket } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { SettingsSubheader } from '../components/SettingsSubheader'
import { useAuth } from '../contexts/AuthContext'
import { useSeason1WinnerUserId } from '../hooks/useSeason1WinnerUserId'
import { isGuestUser } from '../utils/auth'
import { getInboxMessagesForUser } from '../utils/inboxMessages'
import { getInboxRewardsForUser } from '../utils/inboxRewards'

type InboxTab = 'messages' | 'rewards'

export function InboxPage() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const { winnerUserId, loading: winnerLoading } = useSeason1WinnerUserId()
  const [tab, setTab] = useState<InboxTab>('messages')

  const messages = useMemo(
    () => (user ? getInboxMessagesForUser(user, winnerUserId) : []),
    [user, winnerUserId],
  )
  const rewards = useMemo(
    () => (user ? getInboxRewardsForUser(user, winnerUserId) : []),
    [user, winnerUserId],
  )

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

  if (isGuestUser(user)) {
    return <Navigate to="/profile" replace />
  }

  const showRewardsEmpty = tab === 'rewards' && rewards.length === 0
  const showMessagesEmpty = tab === 'messages' && messages.length === 0

  const emptyTitle = tab === 'messages' ? 'No messages yet' : 'No rewards yet'
  const emptyText =
    tab === 'messages'
      ? 'Announcements and updates from Ehwhere will show up here. Nothing for now.'
      : 'Bonuses and gifts you earn will appear here. Nothing for now.'

  return (
    <main className="screen screen--profile-inbox screen--with-nav">
      <SettingsSubheader
        title="Inbox"
        backLabel="Back to profile"
        onBack={() => navigate('/profile')}
      />

      <div className="inbox-body">
        <div className="segment inbox-tabs" role="tablist" aria-label="Inbox categories">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'messages'}
            className={`segment__btn${tab === 'messages' ? ' segment__btn--active' : ''}`}
            onClick={() => setTab('messages')}
          >
            Messages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'rewards'}
            className={`segment__btn${tab === 'rewards' ? ' segment__btn--active' : ''}`}
            onClick={() => setTab('rewards')}
          >
            Rewards
          </button>
        </div>

        <section
          className="inbox-panel"
          aria-label={tab === 'messages' ? 'Messages' : 'Rewards'}
        >
          {tab === 'messages' && messages.length > 0 ? (
            <div className="inbox-messages-card">
              <ul className="inbox-messages-list">
                {messages.map((message) => (
                  <li key={message.id}>
                    <button
                      type="button"
                      className="inbox-message-row"
                      onClick={() => navigate(`/profile/inbox/messages/${message.id}`)}
                    >
                      <span className="inbox-message-row__icon" aria-hidden>
                        <Mail size={20} strokeWidth={2} />
                      </span>
                      <span className="inbox-message-row__content">
                        <span className="inbox-message-row__title">{message.listTitle}</span>
                        <span className="inbox-message-row__preview">{message.listPreview}</span>
                      </span>
                      <ChevronRight className="inbox-message-row__chevron" size={18} strokeWidth={2} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {tab === 'rewards' && rewards.length > 0 ? (
            <div className="inbox-rewards-card">
              <ul className="inbox-rewards-list">
                {rewards.map((reward) => (
                  <li key={reward.couponCode}>
                    <button
                      type="button"
                      className="inbox-reward-row"
                      onClick={() => navigate(reward.routePath)}
                    >
                      <span className="inbox-reward-row__icon" aria-hidden>
                        <Ticket size={20} strokeWidth={2} />
                      </span>
                      <span className="inbox-reward-row__content">
                        <span className="inbox-reward-row__title">{reward.listTitle}</span>
                        <span className="inbox-reward-row__hint">{reward.listHint}</span>
                      </span>
                      <ChevronRight className="inbox-reward-row__chevron" size={18} strokeWidth={2} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {showMessagesEmpty || showRewardsEmpty ? (
            <div className="inbox-empty" role="status">
              <span className="inbox-empty__icon" aria-hidden>
                {tab === 'messages' ? (
                  <Mail size={32} strokeWidth={1.75} />
                ) : (
                  <Gift size={32} strokeWidth={1.75} />
                )}
              </span>
              <p className="inbox-empty__title">{emptyTitle}</p>
              <p className="inbox-empty__text">{emptyText}</p>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  )
}