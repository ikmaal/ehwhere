/** Avatar URLs we allow when saving from GIF pickers (HTTPS only). */
export function isAllowedExternalAvatarUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    if (host.endsWith('.tenor.com')) return true
    if (host.endsWith('.giphy.com')) return true
    if (host.endsWith('.supabase.co')) return true
    return false
  } catch {
    return false
  }
}