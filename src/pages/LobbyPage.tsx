import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Copy,
  Plus,
  Settings,
  MapPin,
  Layers,
  Clock,
  ChevronRight,
  Play,
} from 'lucide-react'
import {
  formatTimePerRound,
  clearActiveLobby,
  loadActiveLobby,
  saveActiveLobby,
  type LobbyNavigationState,
} from '../utils/lobby'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  fetchLobbyMembers,
  fetchLobbyRoom,
  lobbyRoomToNavigation,
  leaveOnlineLobby,
  startOnlineGame,
  subscribeLobbyRoom,
  type LobbyMember,
  type LobbyRoom,
} from '../utils/lobbyApi'
import { locationIdsForRoundsAsync, lobbyToGameState, saveActiveGame } from '../utils/game'

const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const MAX_PLAYERS = 5

function useLobbyState(): LobbyNavigationState | null {
  const location = useLocation()

  return useMemo(() => {
    const fromNav = location.state as LobbyNavigationState | null | undefined
    if (fromNav?.code) {
      saveActiveLobby(fromNav)
      return fromNav
    }
    return loadActiveLobby()
  }, [location.pathname, location.state])
}

export function LobbyPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading, ensureLobbySession } = useAuth()
  const lobby = useLobbyState()
  const [copied, setCopied] = useState(false)
  const [room, setRoom] = useState<LobbyRoom | null>(null)
  const [members, setMembers] = useState<LobbyMember[]>([])
  const [lobbyError, setLobbyError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [guestSessionReady, setGuestSessionReady] = useState(!isSupabaseConfigured)
  const launchedRef = useRef(false)

  const tryEnterSharedGame = useCallback(
    (nextRoom: LobbyRoom) => {
      if (nextRoom.status !== 'playing' || !nextRoom.locationIds?.length) return
      if (nextRoom.gamePhase === 'finished') {
        launchedRef.current = false
        return
      }
      if (launchedRef.current) return
      launchedRef.current = true
      const gameState = {
        ...lobbyToGameState(lobbyRoomToNavigation(nextRoom)),
        locationIds: nextRoom.locationIds,
      }
      saveActiveGame(gameState)
      navigate('/game', { state: gameState })
    },
    [navigate],
  )

  useEffect(() => {
    if (!isSupabaseConfigured || authLoading) return
    if (user) {
      setGuestSessionReady(true)
      return
    }
    if (!lobby?.code) return

    let cancelled = false
    void ensureLobbySession().then(({ error }) => {
      if (cancelled) return
      if (error) setLobbyError(error)
      setGuestSessionReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [authLoading, ensureLobbySession, lobby?.code, user])

  const onlineLobby = isSupabaseConfigured && Boolean(user)

  useEffect(() => {
    if (!lobby?.code || !onlineLobby) return

    let cancelled = false

    void (async () => {
      const fetched = await fetchLobbyRoom(lobby.code)
      if (cancelled) return
      if (!fetched) {
        setLobbyError('Lobby not found. It may have expired.')
        return
      }
      setRoom(fetched)
      const roster = await fetchLobbyMembers(lobby.code)
      if (!cancelled) setMembers(roster)
    })()

    const unsubscribe = subscribeLobbyRoom(lobby.code, {
      onRoomUpdate: (nextRoom) => {
        setRoom(nextRoom)
        tryEnterSharedGame(nextRoom)
      },
      onMembersUpdate: setMembers,
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [lobby?.code, onlineLobby, tryEnterSharedGame])

  if (!lobby?.code) {
    return <Navigate to="/home" replace state={{ joinLobby: true }} />
  }

  if (isSupabaseConfigured && (!guestSessionReady || authLoading)) {
    return (
      <main className="screen screen--lobby screen--with-nav">
        <p className="profile-loading-text">Loading lobby…</p>
      </main>
    )
  }

  const { code, gameMode, rounds, timeMinutes } = room ?? lobby
  const isHost = onlineLobby ? user?.id === room?.hostId : true

  const fallbackPlayers: LobbyMember[] = user
    ? [
        {
          userId: user.id,
          displayName: getDisplayName(user),
          avatarUrl: getAvatarUrl(user),
          isHost: room ? user.id === room.hostId : !onlineLobby,
        },
      ]
    : []

  const roster = onlineLobby ? (members.length > 0 ? members : fallbackPlayers) : fallbackPlayers
  const playerCount = roster.length
  const emptySlots = Math.max(0, MAX_PLAYERS - playerCount)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  async function handleStartGame() {
    if (!lobby || !isHost || starting) return

    const locationIds = await locationIdsForRoundsAsync(rounds)
    launchedRef.current = false

    if (onlineLobby && user && room) {
      setStarting(true)
      setLobbyError(null)
      const error = await startOnlineGame(code, user.id, locationIds)
      setStarting(false)
      if (error) {
        setLobbyError(error)
        return
      }
    }

    tryEnterSharedGame({
      ...(room ?? {
        ...lobby,
        hostId: user?.id ?? '',
        status: 'playing' as const,
        locationIds: null,
        currentRound: 0,
        gamePhase: 'playing' as const,
      }),
      status: 'playing',
      locationIds,
    })
  }

  return (
    <main className="screen screen--lobby screen--with-nav">
      <header className="lobby-room-header">
        <button
          type="button"
          className="lobby-room-icon-btn"
          onClick={() => {
            if (onlineLobby && user && lobby?.code) {
              void leaveOnlineLobby(lobby.code, user.id)
            }
            clearActiveLobby()
            navigate('/home')
          }}
          aria-label="Back"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </button>

        <img
          className="lobby-room-brand"
          src={brandIconUrl}
          alt="Eh Where?"
          decoding="async"
        />

        <button
          type="button"
          className="lobby-room-icon-btn"
          onClick={() => void copyCode()}
          aria-label="Copy lobby code"
        >
          <Copy size={18} strokeWidth={2} />
        </button>
      </header>

      <div className="lobby-room-body">
        <h1 className="lobby-room-title">Lobby</h1>
        <p className="lobby-room-subtitle">Share the lobby code with your friends</p>

        <div className="lobby-code-wrap">
          <p className="lobby-code-label">Lobby code</p>
          <button
            type="button"
            className="lobby-code-card"
            onClick={() => void copyCode()}
          >
            <span className="lobby-code-text">{code}</span>
            <Copy size={18} strokeWidth={2} aria-hidden />
          </button>
          <span className="lobby-code-hint" aria-live="polite">
            {copied ? 'Copied to clipboard' : 'Tap to copy for friends'}
          </span>
        </div>

        <div className="lobby-players-panel">
          <p className="lobby-players-count">
            Players <strong>{playerCount}</strong> / {MAX_PLAYERS}
          </p>
          <ul className="lobby-players">
            {roster.map((player) => (
              <li key={player.userId} className="lobby-player">
                <UserAvatar
                  className="lobby-player__avatar lobby-player__avatar--photo"
                  avatarUrl={player.avatarUrl}
                  useIconFallback={!player.avatarUrl}
                  iconSize={24}
                />
                {player.isHost ? <span className="lobby-player__badge">Host</span> : null}
                <span className="lobby-player__name">{player.displayName}</span>
              </li>
            ))}
            {Array.from({ length: emptySlots }, (_, index) => (
              <li key={`invite-${index}`} className="lobby-player">
                <button type="button" className="lobby-player__invite" aria-label="Invite player">
                  <Plus size={22} strokeWidth={2} />
                </button>
                <span className="lobby-player__name lobby-player__name--muted">Invite</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lobby-room-footer">
        {lobbyError ? (
          <p className="sign-in-banner sign-in-banner--error lobby-room-error">{lobbyError}</p>
        ) : null}

        <section className="lobby-settings-card" aria-label="Lobby settings">
          <div className="lobby-settings-card__head">
            <Settings size={18} strokeWidth={2} />
            <span>Lobby Settings</span>
          </div>

          <div className="lobby-settings-row">
            <MapPin size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Game Mode</span>
            <span className="lobby-settings-row__value">
              {gameMode}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="lobby-settings-row">
            <Layers size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Rounds</span>
            <span className="lobby-settings-row__value">
              {rounds}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
          <div className="lobby-settings-row lobby-settings-row--last">
            <Clock size={18} strokeWidth={2} aria-hidden />
            <span className="lobby-settings-row__label">Time per Round</span>
            <span className="lobby-settings-row__value">
              {formatTimePerRound(timeMinutes)}
              <ChevronRight size={16} strokeWidth={2} />
            </span>
          </div>
        </section>

        {isHost ? (
          <button
            type="button"
            className="lobby-start"
            disabled={starting || Boolean(onlineLobby && !room)}
            onClick={() => void handleStartGame()}
          >
            <Play size={18} strokeWidth={2} />
            {starting ? 'Starting…' : 'Start Game'}
          </button>
        ) : (
          <p className="lobby-waiting">Waiting for the host to start the game…</p>
        )}
      </div>
    </main>
  )
}