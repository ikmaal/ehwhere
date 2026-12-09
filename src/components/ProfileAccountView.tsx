import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Pencil, Crown, MapPin, LogOut } from 'lucide-react'
import { ProfileEditModal } from './ProfileEditModal'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName } from '../utils/auth'
import { ProfileGameHistory } from './ProfileGameHistory'

const heroUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`
const defaultAvatarUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

export function ProfileAccountView() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [editing, setEditing] = useState(false)
  const [profileVersion, setProfileVersion] = useState(0)

  if (!user) return null

  const displayName = getDisplayName(user)
  const avatarUrl = getAvatarUrl(user) ?? defaultAvatarUrl

  return (
    <main className="screen screen--profile-account screen--with-nav">
      <div className="profile-hero">
        <img className="profile-hero__art" src={heroUrl} alt="" aria-hidden decoding="async" />
        <header className="profile-topbar">
          <button
            type="button"
            className="profile-topbar__btn"
            aria-label="Back to home"
            onClick={() => navigate('/')}
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>
          <button
            type="button"
            className="profile-topbar__btn"
            aria-label="Edit profile"
            onClick={() => setEditing(true)}
          >
            <Pencil size={18} strokeWidth={2} />
          </button>
        </header>
      </div>

      <section className="profile-sheet">
        <img
          key={`${user.id}-${profileVersion}-${avatarUrl}`}
          className="profile-avatar"
          src={avatarUrl}
          alt=""
          width={112}
          height={112}
          decoding="async"
        />

        <div className="profile-name-row">
          <h2 className="profile-name">{displayName}</h2>
          <Crown className="profile-crown" size={22} strokeWidth={2} fill="currentColor" />
        </div>
        <div className="profile-badge">
          <MapPin className="profile-badge__pin" size={14} strokeWidth={2} />
          <span>Singapore Explorer</span>
        </div>

        <ProfileGameHistory user={user} />

        <button
          type="button"
          className="profile-sign-out"
          onClick={() => {
            void signOut()
          }}
        >
          <LogOut size={18} strokeWidth={2} />
          Sign Out
        </button>
      </section>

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