import type { User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { recoverAuthSession } from './authSession'

const GUEST_NAME_KEY = 'ehwhere.guestDisplayName'

export function persistGuestDisplayName(name: string): void {
  try {
    localStorage.setItem(GUEST_NAME_KEY, name)
  } catch {
    /* ignore quota / private mode */
  }
}

function getOrCreateGuestDisplayName(): string {
  try {
    const existing = localStorage.getItem(GUEST_NAME_KEY)?.trim()
    if (existing && existing.length >= 2) return existing.slice(0, 32)
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase()
    const name = `Guest ${suffix}`
    localStorage.setItem(GUEST_NAME_KEY, name)
    return name
  } catch {
    return 'Guest'
  }
}

function needsGuestDisplayName(user: User): boolean {
  if (user.is_anonymous !== true) return false
  const meta = user.user_metadata as { display_name?: string } | undefined
  const name = meta?.display_name?.trim()
  if (!name) return true
  return name === 'Player'
}

/** Ensures a Supabase session exists for lobby play (uses anonymous auth when not signed in). */
export async function ensureLobbySession(): Promise<{ user: User | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { user: null, error: null }
  }

  const supabase = getSupabase()
  const restored = await recoverAuthSession(supabase)
  let activeUser = restored?.user ?? null

  if (!activeUser) {
    const { error: anonError } = await supabase.auth.signInAnonymously()
    if (anonError) {
      const message = anonError.message.toLowerCase().includes('anonymous')
        ? 'Guest join is off in Supabase. Enable Anonymous sign-ins under Authentication → Providers.'
        : anonError.message
      return { user: null, error: message }
    }
    const {
      data: { user },
    } = await supabase.auth.getUser()
    activeUser = user
  }

  if (!activeUser) {
    return { user: null, error: 'Could not start a guest session. Try again.' }
  }

  if (needsGuestDisplayName(activeUser)) {
    const displayName = getOrCreateGuestDisplayName()
    const { error: updateError } = await supabase.auth.updateUser({
      data: { display_name: displayName },
    })
    if (updateError) {
      return { user: activeUser, error: updateError.message }
    }
    const {
      data: { user: refreshed },
    } = await supabase.auth.getUser()
    return { user: refreshed ?? activeUser, error: null }
  }

  return { user: activeUser, error: null }
}

export async function updateGuestDisplayName(
  rawName: string,
): Promise<{ name: string | null; error: string | null }> {
  const trimmed = rawName.trim().slice(0, 32)
  if (trimmed.length < 2) {
    return { name: null, error: 'Use at least 2 characters.' }
  }

  persistGuestDisplayName(trimmed)

  if (!isSupabaseConfigured) {
    return { name: trimmed, error: null }
  }

  const supabase = getSupabase()
  const { error } = await supabase.auth.updateUser({
    data: { display_name: trimmed },
  })
  return { name: trimmed, error: error?.message ?? null }
}