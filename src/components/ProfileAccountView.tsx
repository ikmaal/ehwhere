import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, Pencil, Crown, MapPin, LogOut } from 'lucide-react'
import { AppImage } from './AppImage'
import { ProfileEditModal } from './ProfileEditModal'
import { UserAvatar } from './UserAvatar'
import { assetUrl } from '../utils/assetUrl'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName, isGuestUser } from '../utils/auth'
/** Same artwork as home; JPEG keeps the profile header fast to load. */
const heroUrl = assetUrl('ehwhere_home_page.jpg')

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
      <div className="profile-hero">
        <AppImage className="profile-hero__art" src={heroUrl} aria-hidden />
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

        {guest ? (
          <p className="profile-guest-cta">
            <Link to="/sign-up">Create an account</Link> to save your profile and avatar.
          </p>
        ) : null}
      </section>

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