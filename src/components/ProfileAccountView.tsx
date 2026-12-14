import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, Pencil, Crown, MapPin, LogOut } from 'lucide-react'
import { ProfileEditModal } from './ProfileEditModal'
import { ProfileAchievementsSection } from './ProfileAchievementsSection'
import { ProfileStatsSection } from './ProfileStatsSection'
import { UserAvatar } from './UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName, isGuestUser } from '../utils/auth'
const heroUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

export function ProfileAccountView() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [editing, setEditing] = useState(false)
  const [profileVersion, setProfileVersion] = useState(0)

  if (!user) return null

  const guest = isGuestUser(user)
  const displayName = getDisplayName(user)
  const avatarUrl = getAvatarUrl(user)

  return (
    <main className="screen screen--profile-account screen--with-nav">
      <div className="profile-account__scroll">
        <div className="profile-hero">
        <img className="profile-hero__art" src={heroUrl} alt="" aria-hidden decoding="async" />
        <header className="profile-topbar">
          <button
            type="button"
            className="profile-topbar__btn"
            aria-label="Back to home"
            onClick={() => navigate('/home')}
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          {guest ? null : (
            <button
              type="button"
              className="profile-topbar__btn"
              aria-label="Edit profile"
              onClick={() => setEditing(true)}
            >
              <Pencil size={18} strokeWidth={2} />
            </button>
          )}
        </header>
        </div>

        <section className="profile-sheet">
        <UserAvatar
          key={`${user.id}-${profileVersion}-${avatarUrl ?? 'icon'}`}
          className="profile-avatar"
          avatarUrl={avatarUrl}
          useIconFallback={guest}
          iconSize={44}
        />

        <div className="profile-name-row">
          <h2 className="profile-name">{displayName}</h2>
          {guest ? null : (
            <Crown className="profile-crown" size={22} strokeWidth={2} fill="currentColor" />
          )}
        </div>
        <div className="profile-badge">
          <MapPin className="profile-badge__pin" size={14} strokeWidth={2} />
          <span>{guest ? 'Guest player' : 'Singapore Explorer'}</span>
        </div>

        {guest ? null : (
          <>
            <ProfileStatsSection userId={user.id} refreshKey={profileVersion} />
            <ProfileAchievementsSection userId={user.id} refreshKey={profileVersion} />
          </>
        )}

        {guest ? (
          <p className="profile-guest-cta">
            <Link to="/sign-up">Create an account</Link> to save your profile and avatar.
          </p>
        ) : null}

        <div className="profile-sign-out-wrap">
          <button
            type="button"
            className="profile-sign-out"
            onClick={() => {
              void signOut().then(() => navigate('/', { replace: true }))
            }}
          >
            <LogOut size={18} strokeWidth={2} />
            Sign Out
          </button>
        </div>
        </section>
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