import { LogOut } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { getDisplayName } from '../utils/auth'

const iconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

export function ProfileAccountView() {
  const { user, signOut } = useAuth()

  if (!user) return null

  const displayName = getDisplayName(user)

  return (
    <main className="screen screen--profile-account screen--with-nav">
      <div className="profile-account">
        <img className="profile-account__icon" src={iconUrl} alt="" aria-hidden />
        <h1 className="profile-account__name">{displayName}</h1>
        {user.email ? <p className="profile-account__email">{user.email}</p> : null}

        <button
          type="button"
          className="profile-account__sign-out"
          onClick={() => {
            void signOut()
          }}
        >
          <LogOut size={18} strokeWidth={2} />
          Sign Out
        </button>
      </div>
    </main>
  )
}