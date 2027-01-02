import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft, Clock, Layers, MapPin, Play, Trophy } from 'lucide-react'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { isRegisteredUser } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  DAILY_CHALLENGE_GAME_MODE,
  DAILY_CHALLENGE_ROUNDS,
  DAILY_CHALLENGE_TIME_MINUTES,
  dailyChallengeLocationIds,
  formatDailyChallengeResetCountdown,
  getDailyChallengeDateKey,
  hasPlayedDailyChallengeLocal,
  msUntilDailyChallengeReset,
} from '../utils/dailyChallenge'
import {
  fetchDailyChallengeLeaderboard,
  fetchDailyChallengeStatus,
  type DailyChallengeLeaderboardRow,
} from '../utils/dailyChallengeApi'
import { saveActiveGame, type GameNavigationState } from '../utils/game'
import { formatRoundsLabel, formatTimeLabel } from '../utils/lobby'

const dailyHeroUrl = `${import.meta.env.BASE_URL}ehwhere_leaderboard.jpg`
const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`

export function DailyChallengePage() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const [heroMissing, setHeroMissing] = useState(false)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [played, setPlayed] = useState(false)
  const [leaderboard, setLeaderboard] = useState<DailyChallengeLeaderboardRow[]>([])
  const challengeDate = getDailyChallengeDateKey()
  const [resetCountdown, setResetCountdown] = useState(() =>
    formatDailyChallengeResetCountdown(msUntilDailyChallengeReset()),
  )

  useEffect(() => {
    const tick = () => {
      setResetCountdown(formatDailyChallengeResetCountdown(msUntilDailyChallengeReset()))
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    let cancelled = false

    void (async () => {
      if (!isSupabaseConfigured) {
        const localPlayed = hasPlayedDailyChallengeLocal(challengeDate)
        if (!cancelled) {
          setPlayed(localPlayed)
          setLoading(false)
        }
        return
      }

      const [status, board] = await Promise.all([
        fetchDailyChallengeStatus(challengeDate),
        fetchDailyChallengeLeaderboard(challengeDate, 10),
      ])

      if (cancelled) return
      setPlayed(status.played)
      setLeaderboard(board)
      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [challengeDate])

  if (authLoading) {
    return (
      <main className="screen screen--create-lobby screen--daily screen--with-nav">
        <p className="daily-challenge-status" role="status">
          Loading…
        </p>
      </main>
    )
  }

  if (!isRegisteredUser(user)) {
    return <Navigate to="/profile/sign-up" replace state={{ from: '/daily' }} />
  }

  const rules = [
    { label: 'Game Mode', value: DAILY_CHALLENGE_GAME_MODE, icon: MapPin },
    { label: 'Rounds', value: formatRoundsLabel(DAILY_CHALLENGE_ROUNDS), icon: Layers },
    { label: 'Time', value: formatTimeLabel(DAILY_CHALLENGE_TIME_MINUTES), icon: Clock },
  ]

  async function handleStartGame() {
    if (played || starting) return

    setStartError(null)
    setStarting(true)

    try {
      const locationIds = dailyChallengeLocationIds(challengeDate)
      if (locationIds.length < DAILY_CHALLENGE_ROUNDS) {
        setStartError('Could not load today’s locations. Try again later.')
        setStarting(false)
        return
      }

      const game: GameNavigationState = {
        rounds: DAILY_CHALLENGE_ROUNDS,
        timeMinutes: DAILY_CHALLENGE_TIME_MINUTES,
        gameMode: DAILY_CHALLENGE_GAME_MODE,
        locationIds,
        dailyChallenge: true,
        dailyChallengeDate: challengeDate,
      }
      saveActiveGame(game)
      navigate('/game', { state: game })
    } catch {
      setStartError('Could not start the daily challenge. Try again.')
      setStarting(false)
    }
  }

  return (
    <main className="screen screen--create-lobby screen--solo screen--daily screen--with-nav">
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

        <h1 className="create-lobby-title">Daily Challenge</h1>
        <span className="daily-challenge-reset-pill" aria-live="polite">
          Resets in {resetCountdown}
        </span>
      </header>

      <div className="create-lobby-hero-wrap">
        {!heroMissing ? (
          <img
            className="create-lobby-illustration solo-hero daily-challenge-hero"
            src={dailyHeroUrl}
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
          <p className="sign-in-banner sign-in-banner--info">
            Scores are saved on this device only until Supabase is configured.
          </p>
        ) : null}

        {startError ? (
          <p className="sign-in-banner sign-in-banner--error">{startError}</p>
        ) : null}

        <button
          type="button"
          className="lobby-create"
          disabled={starting || loading || played}
          onClick={() => void handleStartGame()}
        >
          <Play size={20} strokeWidth={2} />
          {starting ? 'Starting…' : played ? 'Played today' : 'Start Game'}
        </button>

        {leaderboard.length > 0 ? (
          <section className="daily-challenge-board" aria-label="Today's daily challenge leaderboard">
            <h2 className="daily-challenge-board__title">
              <Trophy size={16} strokeWidth={2} aria-hidden />
              Today&apos;s top scores
            </h2>
            <ol className="daily-challenge-board__list">
              {leaderboard.map((row, index) => (
                <li key={row.userId} className="daily-challenge-board__row">
                  <span className="daily-challenge-board__rank">{index + 1}</span>
                  <UserAvatar
                    className="daily-challenge-board__avatar"
                    avatarUrl={row.avatarUrl}
                    iconSize={28}
                  />
                  <span className="daily-challenge-board__name">
                    {row.displayName}
                    {user?.id === row.userId ? ' (you)' : ''}
                  </span>
                  <span className="daily-challenge-board__score">
                    {row.totalScore.toLocaleString()} pts
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </main>
  )
}