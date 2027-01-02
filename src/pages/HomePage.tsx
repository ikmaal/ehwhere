import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Users, Link2, ChevronRight, UserRound, Swords, CalendarDays } from 'lucide-react'
import { ResumeGameModal } from '../components/ResumeGameModal'
import { useAuth } from '../contexts/AuthContext'
import { isRegisteredUser } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import { formatLobbyCodeInput, loadActiveLobby, type LobbyNavigationState } from '../utils/lobby'
import { persistInProgressGame } from '../utils/rejoinGame'
import {
  fetchInProgressLobbyGame,
  fetchLobbyRoom,
  setLobbyMemberInLobby,
} from '../utils/lobbyApi'
import {
  dismissResumeGamePrompt,
  isResumeGameDismissed,
} from '../utils/resumeGamePrompt'
import {
  forfeitVsMatch,
  pauseVsMatch,
  resumeVsMatch,
} from '../utils/vsMatchmakingApi'

const homeHeroUrl = `${import.meta.env.BASE_URL}ehwhere_home_page.png`

type HomeLocationState = {
  joinLobby?: boolean
  joinCode?: string
  /** After leaving a live game — show the menu instead of resuming the lobby. */
  stayOnHome?: boolean
}

type HomeGate =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'redirect-lobby'; lobby: LobbyNavigationState }

export function HomePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, ensureLobbySession } = useAuth()

  const state = location.state as HomeLocationState | null

  const [gate, setGate] = useState<HomeGate>({ status: 'loading' })
  const [resumeOffer, setResumeOffer] = useState<{
    lobby: LobbyNavigationState
    locationIds: string[]
  } | null>(null)
  const [resumeBusy, setResumeBusy] = useState(false)
  const [resumeError, setResumeError] = useState<string | null>(null)

  useEffect(() => {
    const joinLobby = state?.joinLobby
    if (!joinLobby) return

    const joinCode = state?.joinCode ? formatLobbyCodeInput(state.joinCode) : undefined
    navigate(joinCode ? `/join-lobby?code=${encodeURIComponent(joinCode)}` : '/join-lobby', {
      replace: true,
      state: joinCode ? { joinCode } : null,
    })
  }, [navigate, state?.joinCode, state?.joinLobby])

  useEffect(() => {
    let cancelled = false

    async function resolveEntry() {
      try {
      if (state?.joinLobby) return

      if (state?.stayOnHome) {
        setGate({ status: 'ready' })
        return
      }

      const stored = loadActiveLobby()
      if (!stored || !user || !isSupabaseConfigured) {
        setGate({ status: 'ready' })
        return
      }

      const room = await fetchLobbyRoom(stored.code)
      if (cancelled) return

      if (!room) {
        setGate({ status: 'ready' })
        return
      }

      const inProgress = await fetchInProgressLobbyGame(user.id, stored.code)
      if (cancelled) return

      if (inProgress && !isResumeGameDismissed(stored.code)) {
        setResumeOffer(inProgress)
        setGate({ status: 'ready' })
        return
      }

      const shouldReturnToLobby =
        room.status === 'waiting' ||
        (room.status === 'playing' && room.gamePhase === 'finished')

      if (shouldReturnToLobby) {
        setGate({ status: 'redirect-lobby', lobby: stored })
        return
      }

      setGate({ status: 'ready' })
      } catch {
        if (!cancelled) setGate({ status: 'ready' })
      }
    }

    void resolveEntry()

    return () => {
      cancelled = true
    }
  }, [state?.joinLobby, state?.stayOnHome, user?.id])

  async function handleRejoinGame() {
    if (!resumeOffer || resumeBusy) return

    setResumeBusy(true)
    setResumeError(null)
    if (!user) {
      setResumeBusy(false)
      return
    }

    await ensureLobbySession()

    const isRanked = resumeOffer.lobby.matchKind === 'vs'
    const lobbyCode = resumeOffer.lobby.code

    if (isRanked) {
      const inLobbyErr = await setLobbyMemberInLobby(lobbyCode, user.id, false)
      if (inLobbyErr) {
        setResumeError(inLobbyErr)
        setResumeBusy(false)
        return
      }
      await pauseVsMatch(lobbyCode)
      const { error: resumeError } = await resumeVsMatch(lobbyCode)
      if (resumeError) {
        setResumeError(resumeError)
        setResumeBusy(false)
        return
      }
    }

    const gameState = persistInProgressGame(resumeOffer)
    setResumeOffer(null)
    setResumeBusy(false)
    navigate('/game', { state: gameState })
  }

  async function handleForfeitRankedMatch() {
    if (!resumeOffer || resumeBusy || !user) return

    setResumeBusy(true)
    setResumeError(null)
    const lobbyCode = resumeOffer.lobby.code

    await ensureLobbySession()
    await pauseVsMatch(lobbyCode)
    const { error } = await forfeitVsMatch(lobbyCode)
    if (error) {
      setResumeError(error)
      setResumeBusy(false)
      return
    }

    dismissResumeGamePrompt(lobbyCode)
    const gameState = persistInProgressGame(resumeOffer)
    setResumeOffer(null)
    setResumeBusy(false)
    navigate('/game', { state: gameState })
  }

  function handleDismissResume() {
    if (resumeOffer) {
      dismissResumeGamePrompt(resumeOffer.lobby.code)
    }
    setResumeOffer(null)
    setResumeError(null)
  }

  if (gate.status === 'loading') {
    return (
      <main className="screen screen--home screen--with-nav screen--home-loading">
        <p className="home-loading-text" role="status">
          Loading…
        </p>
      </main>
    )
  }

  if (gate.status === 'redirect-lobby') {
    return <Navigate to="/lobby" replace state={gate.lobby} />
  }

  return (
      <main className="screen screen--home screen--with-nav">
        <img
          className="home-hero"
          src={homeHeroUrl}
          alt="Eh Where? — Guess the location in Singapore"
          decoding="async"
        />

        <div className="menu-list home-menu">
          <button
            type="button"
            className="menu-card menu-card--home"
            onClick={() => {
              if (!isRegisteredUser(user)) {
                navigate('/profile/sign-up', { state: { from: '/daily' } })
                return
              }
              navigate('/daily')
            }}
          >
            <span className="menu-card__icon menu-card__icon--mint">
              <CalendarDays size={22} strokeWidth={2} />
            </span>
            <span className="menu-card__body">
              <p className="menu-card__title">Daily Challenge</p>
              <p className="menu-card__desc">5 rounds · one try per day</p>
            </span>
            <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
          </button>

          <button
            type="button"
            className="menu-card menu-card--home"
            onClick={() => {
              if (!isRegisteredUser(user)) {
                navigate('/profile/sign-up', { state: { from: '/solo' } })
                return
              }
              navigate('/solo')
            }}
          >
            <span className="menu-card__icon menu-card__icon--mint">
              <UserRound size={22} strokeWidth={2} />
            </span>
            <span className="menu-card__body">
              <p className="menu-card__title">Solo Play</p>
              <p className="menu-card__desc">Get to the top of the leaderboard!</p>
            </span>
            <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
          </button>

          <button
            type="button"
            className="menu-card menu-card--home"
            onClick={() => {
              if (!isRegisteredUser(user)) {
                navigate('/profile/sign-up', { state: { from: '/vs' } })
                return
              }
              navigate('/vs')
            }}
          >
            <span className="menu-card__icon menu-card__icon--mint">
              <Swords size={22} strokeWidth={2} />
            </span>
            <span className="menu-card__body">
              <p className="menu-card__title">Ranked Match</p>
              <p className="menu-card__desc">1v1 matchmaking · ELO rated</p>
            </span>
            <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
          </button>

          <div className="home-menu__row">
            <button
              type="button"
              className="menu-card menu-card--home menu-card--home-duo"
              onClick={() => navigate('/create-lobby')}
            >
              <span className="menu-card__icon menu-card__icon--mint">
                <Users size={18} strokeWidth={2} />
              </span>
              <span className="menu-card__body">
                <p className="menu-card__title">Create Lobby</p>
                <p className="menu-card__desc">Play with up to 5 friends</p>
              </span>
              <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
            </button>

            <button
              type="button"
              className="menu-card menu-card--home menu-card--home-duo"
              onClick={() => navigate('/join-lobby')}
            >
              <span className="menu-card__icon menu-card__icon--mint">
                <Link2 size={18} strokeWidth={2} />
              </span>
              <span className="menu-card__body">
                <p className="menu-card__title">Join Game</p>
                <p className="menu-card__desc">Browse lobbies or enter a code</p>
              </span>
              <ChevronRight className="menu-card__chevron" size={20} strokeWidth={2} />
            </button>
          </div>
        </div>

        <ResumeGameModal
          open={resumeOffer != null}
          lobbyCode={resumeOffer?.lobby.code ?? ''}
          busy={resumeBusy}
          variant={resumeOffer?.lobby.matchKind === 'vs' ? 'ranked' : 'friends'}
          errorMessage={resumeError}
          onRejoin={() => void handleRejoinGame()}
          onDismiss={handleDismissResume}
          onForfeit={() => void handleForfeitRankedMatch()}
        />
      </main>
  )
}