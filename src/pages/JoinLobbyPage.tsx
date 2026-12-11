import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Hash, RefreshCw, Users } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import { joinLobbyWithCode } from '../utils/joinLobbyFlow'
import {
  formatLobbyCodeInput,
  formatRoundsLabel,
  formatTimePerRound,
  isValidLobbyCode,
  normalizeLobbyCode,
} from '../utils/lobby'
import {
  fetchInProgressLobbyGame,
  fetchInProgressLobbyGamesForUser,
  fetchJoinableLobbies,
  type InProgressLobbyGameListing,
  type JoinableLobby,
} from '../utils/lobbyApi'
import { persistInProgressGame } from '../utils/rejoinGame'

type JoinLobbyLocationState = {
  joinCode?: string
}

const JOIN_LIST_POLL_MS = 4000
const JOIN_REFRESH_SPIN_MS = 600

export function JoinLobbyPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { user, loading: authLoading, ensureLobbySession } = useAuth()
  const codeFieldId = useId()
  const listId = useId()

  const initialCode = (() => {
    const fromState = (location.state as JoinLobbyLocationState | null)?.joinCode
    const fromQuery = searchParams.get('code')
    const raw = fromState ?? fromQuery ?? ''
    return raw ? formatLobbyCodeInput(raw) : ''
  })()

  const [code, setCode] = useState(initialCode)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [joiningCode, setJoiningCode] = useState<string | null>(null)
  const [lobbies, setLobbies] = useState<JoinableLobby[]>([])
  const [inProgressGames, setInProgressGames] = useState<InProgressLobbyGameListing[]>([])
  const [listLoading, setListLoading] = useState(isSupabaseConfigured)
  const [refreshSpinning, setRefreshSpinning] = useState(false)
  const refreshInFlightRef = useRef(false)
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured)

  const codeReady = isValidLobbyCode(code)
  const online = isSupabaseConfigured

  useEffect(() => {
    if (!online || authLoading) return
    if (user) {
      setSessionReady(true)
      return
    }
    let cancelled = false
    void ensureLobbySession().then(({ error: sessionError }) => {
      if (cancelled) return
      if (sessionError) setError(sessionError)
      setSessionReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [authLoading, ensureLobbySession, online, user])

  useEffect(() => {
    const fromState = (location.state as JoinLobbyLocationState | null)?.joinCode
    if (!fromState) return
    navigate('/join-lobby', { replace: true, state: null })
  }, [location.state, navigate])

  const loadLobbies = useCallback(async () => {
    if (!online) {
      setLobbies([])
      setInProgressGames([])
      setListLoading(false)
      return
    }
    const [next, inProgress] = await Promise.all([
      fetchJoinableLobbies(),
      user?.id ? fetchInProgressLobbyGamesForUser(user.id) : Promise.resolve([]),
    ])
    setLobbies(next)
    setInProgressGames(inProgress)
    setListLoading(false)
  }, [online, user?.id])

  const handleRefreshLobbies = useCallback(async () => {
    if (!online || busy || refreshInFlightRef.current) return
    refreshInFlightRef.current = true
    setRefreshSpinning(true)
    setListLoading(true)
    const startedAt = Date.now()
    try {
      await loadLobbies()
    } finally {
      const remaining = JOIN_REFRESH_SPIN_MS - (Date.now() - startedAt)
      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remaining))
      }
      setRefreshSpinning(false)
      refreshInFlightRef.current = false
    }
  }, [busy, loadLobbies, online])

  useEffect(() => {
    if (!sessionReady) return
    void loadLobbies()
    if (!online) return
    const timer = window.setInterval(() => void loadLobbies(), JOIN_LIST_POLL_MS)
    return () => window.clearInterval(timer)
  }, [loadLobbies, online, sessionReady])

  function handleCodeChange(next: string) {
    setError(null)
    setCode(formatLobbyCodeInput(next))
  }

  async function handleJoin(targetCode: string) {
    const normalized = normalizeLobbyCode(targetCode)
    if (!isValidLobbyCode(normalized)) {
      setError('Enter a valid code like EHW4K9.')
      return
    }

    setBusy(true)
    setJoiningCode(normalized)
    setError(null)

    const { lobby, error: joinError } = await joinLobbyWithCode(
      normalized,
      user,
      ensureLobbySession,
    )

    setBusy(false)
    setJoiningCode(null)

    if (joinError || !lobby) {
      setError(joinError ?? 'Could not join this lobby.')
      void loadLobbies()
      return
    }

    let activeUser = user
    if (!activeUser) {
      const { user: sessionUser } = await ensureLobbySession()
      activeUser = sessionUser
    }

    if (activeUser) {
      const resume = await fetchInProgressLobbyGame(activeUser.id, normalized)
      if (resume) {
        navigate('/game', { state: persistInProgressGame(resume) })
        return
      }
    }

    navigate('/lobby', { state: lobby })
  }

  async function handleRejoinGame(entry: InProgressLobbyGameListing) {
    if (busy) return

    setBusy(true)
    setJoiningCode(entry.lobby.code)
    setError(null)

    let activeUser = user
    if (!activeUser) {
      const { user: sessionUser, error: sessionError } = await ensureLobbySession()
      if (sessionError || !sessionUser) {
        setError(sessionError ?? 'Could not rejoin right now. Try again.')
        setBusy(false)
        setJoiningCode(null)
        return
      }
      activeUser = sessionUser
    }

    const verified = await fetchInProgressLobbyGame(activeUser.id, entry.lobby.code)
    setBusy(false)
    setJoiningCode(null)

    if (!verified) {
      setError('This game is no longer in progress.')
      void loadLobbies()
      return
    }

    navigate('/game', { state: persistInProgressGame(verified) })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void handleJoin(code)
  }

  if (online && (!sessionReady || authLoading)) {
    return (
      <main className="screen screen--join-lobby screen--with-nav">
        <p className="profile-loading-text">Loading…</p>
      </main>
    )
  }

  return (
    <main className="screen screen--join-lobby screen--with-nav">
      <header className="join-lobby-page-header">
        <button
          type="button"
          className="join-lobby-page-header__back"
          onClick={() => navigate('/home')}
          aria-label="Back to home"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>
        <h1 className="join-lobby-page-header__title">Join Game</h1>
        {online ? (
          <button
            type="button"
            className="join-lobby-page-header__refresh"
            onClick={() => void handleRefreshLobbies()}
            aria-label="Refresh lobby list"
            aria-busy={refreshSpinning}
            disabled={busy}
          >
            <RefreshCw
              size={18}
              strokeWidth={2}
              aria-hidden
              className={
                refreshSpinning ? 'join-lobby-page-header__refresh-icon--spin' : undefined
              }
            />
          </button>
        ) : (
          <span className="join-lobby-page-header__spacer" aria-hidden />
        )}
      </header>

      <p className="join-lobby-page-intro">
        {online
          ? 'Enter a code from your host, or pick an open lobby below.'
          : 'Enter the lobby code your host shared with you.'}
      </p>

      <section className="join-lobby-code-panel" aria-labelledby={codeFieldId}>
        <h2 id={codeFieldId} className="join-lobby-code-panel__title">
          Lobby code
        </h2>

        <form className="join-lobby-code-panel__form" onSubmit={handleSubmit}>
          <label className="join-lobby-code-field join-lobby-code-field--page">
            <Hash className="join-lobby-code-field__icon" size={18} strokeWidth={2} />
            <input
              type="text"
              name="lobbyCode"
              value={code}
              onChange={(event) => handleCodeChange(event.target.value)}
              placeholder="EHWABC"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              maxLength={6}
              disabled={busy}
            />
          </label>

          {error ? (
            <p className="sign-in-banner sign-in-banner--error" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="lobby-create join-lobby-code-panel__submit"
            disabled={!codeReady || busy}
          >
            {busy && joiningCode === normalizeLobbyCode(code) ? 'Joining…' : 'Join with code'}
          </button>
        </form>
      </section>

      {online ? (
        <>
          {inProgressGames.length > 0 ? (
            <section
              className="join-lobby-list-section join-lobby-list-section--rejoin"
              aria-label="Games in progress"
            >
              <h2 className="join-lobby-list-section__title">Games in progress</h2>
              <ul className="join-lobby-list">
                {inProgressGames.map((game) => {
                  const isRejoining =
                    busy && joiningCode === normalizeLobbyCode(game.lobby.code)
                  const roundLabel = `Round ${game.currentRound + 1} of ${game.totalRounds}`
                  return (
                    <li key={game.lobby.code}>
                      <button
                        type="button"
                        className="join-lobby-card join-lobby-card--rejoin"
                        onClick={() => void handleRejoinGame(game)}
                        disabled={busy}
                      >
                        <span className="join-lobby-card__main">
                          <span className="join-lobby-card__code">{game.lobby.code}</span>
                          <span className="join-lobby-card__meta">
                            {game.gameMode} · {roundLabel}
                          </span>
                          <span className="join-lobby-card__host">
                            Host: {game.hostDisplayName}
                          </span>
                        </span>
                        <span className="join-lobby-card__aside">
                          <span className="join-lobby-card__live">Live</span>
                          <span className="join-lobby-card__action join-lobby-card__action--rejoin">
                            {isRejoining ? 'Rejoining…' : 'Rejoin game'}
                            {!isRejoining ? (
                              <ChevronRight size={18} strokeWidth={2} aria-hidden />
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

        <section className="join-lobby-list-section" aria-labelledby={listId}>
          <h2 id={listId} className="join-lobby-list-section__title">
            Open lobbies
          </h2>

          {listLoading && lobbies.length === 0 ? (
            <p className="join-lobby-list-empty">Loading lobbies…</p>
          ) : lobbies.length === 0 ? (
            <p className="join-lobby-list-empty">
              No open lobbies right now. Create one or enter a code below.
            </p>
          ) : (
            <ul className="join-lobby-list">
              {lobbies.map((lobby) => {
                const isJoining = busy && joiningCode === normalizeLobbyCode(lobby.code)
                return (
                  <li key={lobby.code}>
                    <button
                      type="button"
                      className="join-lobby-card"
                      onClick={() => void handleJoin(lobby.code)}
                      disabled={busy}
                    >
                      <span className="join-lobby-card__main">
                        <span className="join-lobby-card__code">{lobby.code}</span>
                        <span className="join-lobby-card__meta">
                          {lobby.gameMode} · {formatRoundsLabel(lobby.rounds)} ·{' '}
                          {formatTimePerRound(lobby.timeMinutes)}
                        </span>
                        <span className="join-lobby-card__host">
                          Host: {lobby.hostDisplayName}
                        </span>
                      </span>
                      <span className="join-lobby-card__aside">
                        <span className="join-lobby-card__players">
                          <Users size={15} strokeWidth={2} aria-hidden />
                          {lobby.playerCount}/{lobby.maxPlayers}
                        </span>
                        <span className="join-lobby-card__action">
                          {isJoining ? 'Joining…' : 'Join'}
                          {!isJoining ? (
                            <ChevronRight size={18} strokeWidth={2} aria-hidden />
                          ) : null}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
        </>
      ) : null}
    </main>
  )
}