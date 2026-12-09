import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { ProfileAccountView } from '../components/ProfileAccountView'
import { useAuth } from '../contexts/AuthContext'
import { formatAuthError, isRegisteredUser } from '../utils/auth'

const signInHeroUrl = `${import.meta.env.BASE_URL}ehwhere_signin.jpg`
const skylineUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

export function ProfilePage() {
  const { user, loading, isConfigured, signIn, resetPassword } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) {
    return (
      <main className="screen screen--profile-loading screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
      </main>
    )
  }

  if (isRegisteredUser(user)) {
    return <ProfileAccountView />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setInfo(null)

    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')

    if (!email || !password) {
      setError('Enter your email and password.')
      return
    }

    setBusy(true)
    const { error: signInError } = await signIn(email, password)
    setBusy(false)

    if (signInError) {
      setError(formatAuthError(signInError))
    }
  }

  async function handleForgotPassword() {
    setError(null)
    setInfo(null)
    const email = window.prompt('Enter your email to reset your password:')
    if (!email?.trim()) return

    setBusy(true)
    const { error: resetError } = await resetPassword(email.trim())
    setBusy(false)

    if (resetError) {
      setError(formatAuthError(resetError))
      return
    }
    setInfo('If an account exists for that email, we sent a reset link.')
  }

  return (
    <main
      className="screen screen--sign-in screen--with-nav"
      style={{ ['--sign-in-skyline' as string]: `url(${skylineUrl})` }}
    >
      <img
        className="sign-in-hero"
        src={signInHeroUrl}
        alt=""
        aria-hidden
        decoding="async"
      />

      <div className="sign-in-sheet">
        <h1 className="sign-in-title">Sign In</h1>

        {!isConfigured ? (
          <p className="sign-in-banner sign-in-banner--warn">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
            <code>.env.local</code>, then restart the dev server.
          </p>
        ) : null}

        <form className="sign-in-form" onSubmit={handleSubmit}>
          <label className="sign-in-field">
            <Mail className="sign-in-field__icon" size={18} strokeWidth={2} />
            <input
              type="email"
              name="email"
              placeholder="Email"
              autoComplete="email"
              disabled={busy}
              required
            />
          </label>

          <label className="sign-in-field">
            <Lock className="sign-in-field__icon" size={18} strokeWidth={2} />
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Password"
              autoComplete="current-password"
              disabled={busy}
              required
            />
            <button
              type="button"
              className="sign-in-field__toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              disabled={busy}
            >
              {showPassword ? (
                <EyeOff size={18} strokeWidth={2} />
              ) : (
                <Eye size={18} strokeWidth={2} />
              )}
            </button>
          </label>

          {error ? <p className="sign-in-banner sign-in-banner--error">{error}</p> : null}
          {info ? <p className="sign-in-banner sign-in-banner--info">{info}</p> : null}

          <div className="sign-in-forgot-wrap">
            <button
              type="button"
              className="sign-in-forgot"
              onClick={() => {
                void handleForgotPassword()
              }}
              disabled={busy || !isConfigured}
            >
              Forgot Password?
            </button>
          </div>

          <button type="submit" className="sign-in-submit" disabled={busy || !isConfigured}>
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="sign-in-footer">
          Don&apos;t have an account?{' '}
          <Link to="/profile/sign-up" className="sign-in-signup sign-in-signup--link">
            Sign Up
          </Link>
        </p>
      </div>
    </main>
  )
}