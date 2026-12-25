import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { UserProfilePreview } from '../types/userProfile'

const PublicProfileModal = lazy(async () => {
  const module = await import('../components/PublicProfileModal')
  return { default: module.PublicProfileModal }
})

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
            <Suspense fallback={null}>
              <PublicProfileModal profile={profile} onClose={() => setProfile(null)} />
            </Suspense>,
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