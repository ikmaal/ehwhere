import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Clock, Layers, MapPin, Swords, Trophy } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isRegisteredUser } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  RANKED_GAME_MODE,
  RANKED_ROUNDS,
  RANKED_TIME_MINUTES,
} from '../utils/rankedMatch'
import { formatRoundsLabel, formatTimeLabel } from '../utils/lobby'
import { fetchPlayerElo } from '../utils/vsMatchmakingApi'

const rankedHeroUrl = `${import.meta.env.BASE_URL}ehwhere_ranked.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

export function RankedMatchPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [heroMissing, setHeroMissing] = useState(false)
  const [elo, setElo] = useState(1000)
  const [eloLoading, setEloLoading] = useState(true)

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured) {
      setEloLoading(false)
      return
    }
    let cancelled = false
    void fetchPlayerElo(user.id).then((row) => {
      if (cancelled) return
      if (row) setElo(row.elo)
      setEloLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id])

  if (!isRegisteredUser(user)) {
    return <Navigate to="/profile/sign-up" replace state={{ from: '/vs' }} />
  }

  const rules = [
    { label: 'Game Mode', value: RANKED_GAME_MODE, icon: MapPin },
    { label: 'Rounds', value: formatRoundsLabel(RANKED_ROUNDS), icon: Layers },
    { label: 'Time', value: formatTimeLabel(RANKED_TIME_MINUTES), icon: Clock },
    {
      label: 'Your ELO',
      value: eloLoading ? '—' : elo.toLocaleString(),
      icon: Trophy,
    },
  ]

  return (
    <main className="screen screen--create-lobby screen--solo screen--ranked screen--with-nav">
      <header className="create-lobby-header">
        <button
          type="button"
          className="create-lobby-back"
          onClick={() => navigate('/home')}
          aria-label="Back"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>

        <img
          className="create-lobby-brand"
          src={brandIconUrl}
          alt="Eh Where?"
          decoding="async"
        />

        <h1 className="create-lobby-title">Ranked Match</h1>
        <p className="create-lobby-subtitle">1v1 matchmaking · win or lose ELO</p>
      </header>

      <div className="create-lobby-hero-wrap">
        {!heroMissing ? (
          <img
            className="create-lobby-illustration solo-hero ranked-hero"
            src={rankedHeroUrl}
            alt=""
            aria-hidden
            decoding="async"
            onError={() => setHeroMissing(true)}
          />
        ) : (
          <div className="solo-hero-placeholder" aria-hidden>
            <span className="solo-hero-placeholder__label">Header image</span>
          </div>
        )}
      </div>

      <div className="lobby-sheet">
        <ul className="lobby-options lobby-options--static">
          {rules.map(({ label, value, icon: Icon }) => (
            <li key={label}>
              <div className="lobby-option lobby-option--static">
                <span className="lobby-option__icon" aria-hidden>
                  <Icon size={18} strokeWidth={2} />
                </span>
                <span className="lobby-option__label">{label}</span>
                <span className="lobby-option__value">{value}</span>
              </div>
            </li>
          ))}
        </ul>

        {!isSupabaseConfigured ? (
          <p className="sign-in-banner sign-in-banner--error">
            Ranked Match requires Supabase. Check your .env.local settings.
          </p>
        ) : null}

        <button
          type="button"
          className="lobby-create"
          disabled={!isSupabaseConfigured}
          onClick={() => navigate('/vs/queue')}
        >
          <Swords size={20} strokeWidth={2} />
          Find Match
        </button>
      </div>
    </main>
  )
}