import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { PublicProfileModal } from '../components/PublicProfileModal'
import type { UserProfilePreview } from '../components/UserProfileAvatarTrigger'

type PublicProfileContextValue = {
  openPublicProfile: (profile: UserProfilePreview) => void
}

const PublicProfileContext = createContext<PublicProfileContextValue | null>(null)

export function PublicProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfilePreview | null>(null)

  const openPublicProfile = useCallback((next: UserProfilePreview) => {
    setProfile(next)
  }, [])

  const value = useMemo(() => ({ openPublicProfile }), [openPublicProfile])

  return (
    <PublicProfileContext.Provider value={value}>
      {children}
      {profile
        ? createPortal(
            <PublicProfileModal profile={profile} onClose={() => setProfile(null)} />,
            document.body,
          )
        : null}
    </PublicProfileContext.Provider>
  )
}

export function usePublicProfile(): PublicProfileContextValue {
  const ctx = useContext(PublicProfileContext)
  if (!ctx) {
    throw new Error('usePublicProfile must be used within PublicProfileProvider')
  }
  return ctx
}