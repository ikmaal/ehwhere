import type { User } from '@supabase/supabase-js'

export function isRegisteredUser(user: User | null | undefined): boolean {
  return Boolean(user && user.is_anonymous !== true)
}

export function isGuestUser(user: User | null | undefined): boolean {
  return Boolean(user?.is_anonymous === true)
}

/** All emails Supabase associates with the signed-in user (top-level + identities). */
export function getAuthUserEmails(user: User): string[] {
  const emails = new Set<string>()
  const add = (value: string | null | undefined) => {
    if (!value?.includes('@')) return
    emails.add(value.trim().toLowerCase())
  }

  add(user.email)
  const meta = user.user_metadata as { email?: string } | undefined
  add(meta?.email)

  for (const identity of user.identities ?? []) {
    const data = identity.identity_data as { email?: string } | undefined
    add(data?.email)
  }

  return [...emails]
}

export function getDisplayName(user: User): string {
  const meta = user.user_metadata as { display_name?: string; full_name?: string } | undefined
  const fromMeta = meta?.display_name?.trim() || meta?.full_name?.trim()
  if (fromMeta) return fromMeta
  const emailLocal = user.email?.split('@')[0]?.trim()
  return emailLocal || 'Player'
}

export function getUsername(user: User): string {
  const meta = user.user_metadata as { username?: string } | undefined
  const fromMeta = meta?.username?.trim()
  if (fromMeta) return fromMeta.replace(/^@/, '')
  const base = getDisplayName(user)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[^a-z0-9_]/g, '')
  return base || 'player'
}

export function getAvatarUrl(user: User): string | null {
  const meta = user.user_metadata as { avatar_url?: string } | undefined
  const url = meta?.avatar_url?.trim()
  return url || null
}

export function formatAuthError(message: string): string {
  if (message.toLowerCase().includes('invalid login credentials')) {
    return 'Incorrect email or password.'
  }
  if (message.toLowerCase().includes('user already registered')) {
    return 'An account with this email already exists. Try signing in.'
  }
  if (message.toLowerCase().includes('password should be at least')) {
    return 'Password must be at least 6 characters.'
  }
  return message
}