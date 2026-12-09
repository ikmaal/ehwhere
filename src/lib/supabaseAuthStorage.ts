/** Persists auth tokens in localStorage; survives app restarts and PWA relaunch. */
export const supabaseAuthStorageKey = 'ehwhere.supabase.auth'

export const supabaseAuthStorage = {
  getItem(key: string): string | null {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value)
    } catch {
      // Private mode / quota — session may not survive restart.
    }
  },
  removeItem(key: string): void {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
  },
}