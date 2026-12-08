import type { User } from '@supabase/supabase-js'

export function getDisplayName(user: User): string {
  const meta = user.user_metadata as { display_name?: string; full_name?: string } | undefined
  const fromMeta = meta?.display_name?.trim() || meta?.full_name?.trim()
  if (fromMeta) return fromMeta
  const emailLocal = user.email?.split('@')[0]?.trim()
  return emailLocal || 'Player'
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