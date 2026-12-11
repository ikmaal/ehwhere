/** Where Supabase should send users after email confirm or password reset. */
export function authRedirectUrl(path = 'home'): string {
  const base = import.meta.env.BASE_URL
  const prefix = base.endsWith('/') ? base : `${base}/`
  const segment = path.replace(/^\//, '')
  return `${window.location.origin}${prefix}${segment}`
}