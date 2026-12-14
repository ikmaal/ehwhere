import type { Session, SupabaseClient } from '@supabase/supabase-js'

/** Loads session from storage and refreshes tokens when the access token is stale. */
export async function recoverAuthSession(supabase: SupabaseClient): Promise<Session | null> {
  const {
    data: { session: storedSession },
    error: sessionError,
  } = await supabase.auth.getSession()

  if (sessionError) return null
  if (!storedSession) return null

  const expiresAt = storedSession.expires_at ?? 0
  const nowSec = Math.floor(Date.now() / 1000)
  const accessStillValid = expiresAt > nowSec + 30

  if (accessStillValid) {
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (!userError && userData.user) return storedSession
  }

  const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession()
  if (refreshError || !refreshed.session) {
    return storedSession.expires_at && storedSession.expires_at > nowSec
      ? storedSession
      : null
  }

  return refreshed.session
}

export function refreshSessionOnAppVisible(supabase: SupabaseClient): void {
  void (async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) return
    await supabase.auth.refreshSession()
  })()
}