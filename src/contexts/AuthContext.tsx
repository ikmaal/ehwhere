import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { recoverAuthSession, refreshSessionOnAppVisible } from '../utils/authSession'
import { authRedirectUrl } from '../utils/authRedirect'
import { ensureLobbySession as ensureLobbySessionUtil } from '../utils/lobbySession'

type AuthContextValue = {
  session: Session | null
  user: User | null
  loading: boolean
  isConfigured: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
  ensureLobbySession: () => Promise<{ user: User | null; error: string | null }>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const AUTH_BOOT_TIMEOUT_MS = 12_000

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false)
      return
    }

    const supabase = getSupabase()
    let active = true

    const bootTimeout = window.setTimeout(() => {
      if (!active) return
      setLoading(false)
    }, AUTH_BOOT_TIMEOUT_MS)

    void recoverAuthSession(supabase)
      .then((restored) => {
        if (!active) return
        setSession(restored)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setSession(null)
        setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setLoading(false)
    })

    const onWindowFocus = () => refreshSessionOnAppVisible(supabase)
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        refreshSessionOnAppVisible(supabase)
      }
    }
    window.addEventListener('focus', onWindowFocus)
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      active = false
      window.clearTimeout(bootTimeout)
      subscription.unsubscribe()
      window.removeEventListener('focus', onWindowFocus)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured on this build.' }
    }
    const { error } = await getSupabase().auth.signInWithPassword({ email, password })
    return { error: error?.message ?? null }
  }, [])

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured on this build.', needsEmailConfirmation: false }
    }
    const trimmedName = displayName.trim()
    const { data, error } = await getSupabase().auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: authRedirectUrl('home'),
        data: {
          display_name: trimmedName,
        },
      },
    })
    return {
      error: error?.message ?? null,
      needsEmailConfirmation: !data.session,
    }
  }, [])

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured) return
    await getSupabase().auth.signOut()
  }, [])

  const ensureLobbySession = useCallback(async () => ensureLobbySessionUtil(), [])

  const resetPassword = useCallback(async (email: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase is not configured on this build.' }
    }
    const { error } = await getSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: authRedirectUrl('home'),
    })
    return { error: error?.message ?? null }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      isConfigured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      resetPassword,
      ensureLobbySession,
    }),
    [session, loading, signIn, signUp, signOut, resetPassword, ensureLobbySession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}