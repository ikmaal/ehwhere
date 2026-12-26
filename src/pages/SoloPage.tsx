import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Clock, Layers, MapPin, Play } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isRegisteredUser } from '../utils/auth'
import {
  locationIdsForRoundsAsync,
  saveActiveGame,
  type GameNavigationState,
} from '../utils/game'
import { formatRoundsLabel, formatTimeLabel } from '../utils/lobby'

const soloHeroUrl = `${import.meta.env.BASE_URL}ehwhere_soloplay.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

const SOLO_GAME_MODE = 'Classic'
const SOLO_ROUNDS = 5
const SOLO_TIME_MINUTES = 1

export function SoloPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [heroMissing, setHeroMissing] = useState(false)

  if (!isRegisteredUser(user)) {
    return <Navigate to="/profile/sign-up" replace state={{ from: '/solo' }} />
  }

  const rules = [
    { label: 'Game Mode', value: SOLO_GAME_MODE, icon: MapPin },
    { label: 'Rounds', value: formatRoundsLabel(SOLO_ROUNDS), icon: Layers },
    { label: 'Time', value: formatTimeLabel(SOLO_TIME_MINUTES), icon: Clock },
  ]

  async function handleStartGame() {
    setStartError(null)
    setStarting(true)
    try {
      const locationIds = await locationIdsForRoundsAsync(SOLO_ROUNDS)
      const game: GameNavigationState = {
        rounds: SOLO_ROUNDS,
        timeMinutes: SOLO_TIME_MINUTES,
        gameMode: SOLO_GAME_MODE,
        locationIds,
        soloRanked: true,
      }
      saveActiveGame(game)
      navigate('/game', { state: game })
    } catch {
      setStartError('Could not start the game. Try again.')
      setStarting(false)
    }
  }

  return (
    <main className="screen screen--create-lobby screen--solo screen--with-nav">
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

        <h1 className="create-lobby-title">Solo Play</h1>
        <p className="create-lobby-subtitle">Get to the top of the leaderboard!</p>
      </header>

      <div className="create-lobby-hero-wrap">
        {!heroMissing ? (
          <img
            className="create-lobby-illustration solo-hero"
            src={soloHeroUrl}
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

        {startError ? (
          <p className="sign-in-banner sign-in-banner--error">{startError}</p>
        ) : null}

        <button
          type="button"
          className="lobby-create"
          disabled={starting}
          onClick={() => void handleStartGame()}
        >
          <Play size={20} strokeWidth={2} />
          {starting ? 'Starting…' : 'Start Game'}
        </button>
      </div>
    </main>
  )
}