import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { formatAuthError } from '../utils/auth'

const signInHeroUrl = `${import.meta.env.BASE_URL}ehwhere_signin.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const skylineUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

export function WelcomePage() {
  const navigate = useNavigate()
  const { user, loading, isConfigured, signIn, resetPassword, ensureLobbySession } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  if (loading) {
    return (
      <div className="phone">
        <main className="screen screen--sign-in screen--welcome">
          <p className="profile-loading-text welcome-loading">Loading…</p>
        </main>
      </div>
    )
  }

  if (user) {
    return <Navigate to="/home" replace />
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
      return
    }

    navigate('/home', { replace: true })
  }

  async function handleContinueAsGuest() {
    setError(null)
    setInfo(null)

    if (!isConfigured) {
      navigate('/home', { replace: true })
      return
    }

    setBusy(true)
    const { error: guestError } = await ensureLobbySession()
    setBusy(false)

    if (guestError) {
      setError(guestError)
      return
    }

    navigate('/home', { replace: true })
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
    <div className="phone">
      <main
        className="screen screen--sign-in screen--welcome"
        style={{ ['--sign-in-skyline' as string]: `url(${skylineUrl})` }}
      >
        <img
          className="sign-in-hero sign-in-hero--welcome"
          src={signInHeroUrl}
          alt=""
          aria-hidden
          decoding="async"
        />

        <div className="sign-in-sheet sign-in-sheet--welcome">
          <img
            className="sign-in-sheet-icon"
            src={brandIconUrl}
            alt=""
            aria-hidden
            width={64}
            decoding="async"
          />
          <p className="sign-in-lead">Sign in or play as a guest to start exploring Singapore.</p>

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
                disabled={busy || loading}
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
                disabled={busy || loading}
                required
              />
              <button
                type="button"
                className="sign-in-field__toggle"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={busy || loading}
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
                disabled={busy || loading || !isConfigured}
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              className="sign-in-submit"
              disabled={busy || loading || !isConfigured}
            >
              {busy ? 'Please wait…' : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            className="sign-in-guest"
            disabled={busy || loading}
            onClick={() => {
              void handleContinueAsGuest()
            }}
          >
            Continue as guest
          </button>

          <p className="sign-in-footer">
            Don&apos;t have an account?{' '}
            <Link to="/sign-up" className="sign-in-signup sign-in-signup--link">
              Sign Up
            </Link>
          </p>
        </div>
      </main>
    </div>
  )
}