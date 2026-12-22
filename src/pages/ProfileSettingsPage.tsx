import { useState } from 'react'
import { ChevronLeft, ChevronRight, LogOut, MessageSquare, Inbox } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ProfileEditModal } from '../components/ProfileEditModal'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName, isGuestUser } from '../utils/auth'
import { canViewFeedbackInbox } from '../utils/feedbackApi'

export function ProfileSettingsPage() {
  const navigate = useNavigate()
  const { user, loading, signOut } = useAuth()
  const [editing, setEditing] = useState(false)
  const [profileVersion, setProfileVersion] = useState(0)

  if (loading) {
    return (
      <main className="screen screen--profile-settings screen--profile-settings-loading screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  if (isGuestUser(user)) {
    return <Navigate to="/profile" replace />
  }

  const displayName = getDisplayName(user)
  const avatarUrl = getAvatarUrl(user)
  const showFeedbackInbox = canViewFeedbackInbox(user)

  return (
    <main className="screen screen--profile-settings screen--with-nav">
      <header className="settings-header">
        <button
          type="button"
          className="settings-header__btn"
          aria-label="Back to profile"
          onClick={() => navigate('/profile')}
        >
          <ChevronLeft size={22} strokeWidth={2} />
        </button>
        <h1 className="settings-header__title">Settings</h1>
        <span className="settings-header__spacer" aria-hidden />
      </header>

      <div className="settings-body">
        <section className="settings-section" aria-labelledby="settings-account-heading">
          <h2 id="settings-account-heading" className="settings-section__label">
            Account
          </h2>
          <div className="settings-card">
            <button
              type="button"
              className="settings-row"
              onClick={() => setEditing(true)}
            >
              <UserAvatar
                key={`${user.id}-${profileVersion}-${avatarUrl ?? 'icon'}`}
                className="settings-row__avatar"
                avatarUrl={avatarUrl}
                iconSize={22}
              />
              <span className="settings-row__content">
                <span className="settings-row__title">Edit profile</span>
                <span className="settings-row__hint">{displayName}</span>
              </span>
              <ChevronRight className="settings-row__chevron" size={18} strokeWidth={2} aria-hidden />
            </button>
          </div>
          <p className="settings-section__footnote">Update your display name and avatar.</p>
        </section>

        <section className="settings-section" aria-labelledby="settings-support-heading">
          <h2 id="settings-support-heading" className="settings-section__label">
            Support
          </h2>
          <div className="settings-card">
            <button
              type="button"
              className="settings-row settings-row--icon-only"
              onClick={() => navigate('/profile/feedback')}
            >
              <span className="settings-row__icon" aria-hidden>
                <MessageSquare size={20} strokeWidth={2} />
              </span>
              <span className="settings-row__content">
                <span className="settings-row__title">Any feedback?</span>
                <span className="settings-row__hint">Share ideas or report issues</span>
              </span>
              <ChevronRight className="settings-row__chevron" size={18} strokeWidth={2} aria-hidden />
            </button>
            {showFeedbackInbox ? (
              <button
                type="button"
                className="settings-row settings-row--icon-only settings-row--bordered"
                onClick={() => navigate('/profile/feedback/inbox')}
              >
                <span className="settings-row__icon" aria-hidden>
                  <Inbox size={20} strokeWidth={2} />
                </span>
                <span className="settings-row__content">
                  <span className="settings-row__title">Feedback inbox</span>
                  <span className="settings-row__hint">View submissions from players</span>
                </span>
                <ChevronRight className="settings-row__chevron" size={18} strokeWidth={2} aria-hidden />
              </button>
            ) : null}
          </div>
        </section>

        <footer className="settings-footer">
          <button
            type="button"
            className="settings-sign-out"
            onClick={() => {
              void signOut().then(() => navigate('/', { replace: true }))
            }}
          >
            <LogOut size={16} strokeWidth={2} />
            Sign Out
          </button>
        </footer>
      </div>

      {editing ? (
        <ProfileEditModal
          user={user}
          onClose={() => setEditing(false)}
          onSaved={() => setProfileVersion((value) => value + 1)}
        />
      ) : null}
    </main>
  )
}