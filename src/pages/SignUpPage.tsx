import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { User, Mail, Lock, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { formatAuthError } from '../utils/auth'

const signInHeroUrl = `${import.meta.env.BASE_URL}sign_in_hero.jpg`
const skylineUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

type SignUpLocationState = {
  from?: string
}

export function SignUpPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const returnTo = (location.state as SignUpLocationState | null)?.from
  const { isConfigured, signUp } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setInfo(null)

    const form = new FormData(event.currentTarget)
    const displayName = String(form.get('displayName') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')

    if (!displayName) {
      setError('Choose a display name.')
      return
    }
    if (!email || !password) {
      setError('Enter your email and password.')
      return
    }

    setBusy(true)
    const { error: signUpError, needsEmailConfirmation } = await signUp(
      email,
      password,
      displayName,
    )
    setBusy(false)

    if (signUpError) {
      setError(formatAuthError(signUpError))
      return
    }

    if (needsEmailConfirmation) {
      setInfo('Check your email for a confirmation link, then sign in.')
      return
    }

    navigate(returnTo ?? '/profile', { replace: true })
  }

  return (
    <div className="phone">
      <main
        className="screen screen--sign-in screen--sign-up"
        style={{ ['--sign-in-skyline' as string]: `url(${skylineUrl})` }}
      >
      <img
        className="sign-in-hero sign-in-hero--compact"
        src={signInHeroUrl}
        alt=""
        aria-hidden
        decoding="async"
      />

      <div className="sign-in-sheet sign-in-sheet--signup">
        <h1 className="sign-in-title">Sign Up</h1>

        {!isConfigured ? (
          <p className="sign-in-banner sign-in-banner--warn">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
            <code>.env.local</code>, then restart the dev server.
          </p>
        ) : null}

        <form className="sign-in-form" onSubmit={handleSubmit}>
          <label className="sign-in-field">
            <User className="sign-in-field__icon" size={18} strokeWidth={2} />
            <input
              type="text"
              name="displayName"
              placeholder="Display name"
              autoComplete="nickname"
              disabled={busy}
              required
              minLength={2}
              maxLength={32}
            />
          </label>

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
              autoComplete="new-password"
              disabled={busy}
              required
              minLength={6}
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

          <button type="submit" className="sign-in-submit" disabled={busy || !isConfigured}>
            {busy ? 'Creating account…' : 'Sign Up'}
          </button>
        </form>

        <p className="sign-in-footer">
          Already have an account?{' '}
          <Link to="/" className="sign-in-signup sign-in-signup--link">
            Sign In
          </Link>
        </p>
      </div>
      </main>
    </div>
  )
}