import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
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
import { getAvatarUrl, getDisplayName, isGuestUser } from '../utils/auth'
import { updateGuestDisplayName } from '../utils/lobbySession'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  fetchLobbyMembers,
  fetchLobbyRoom,
  lobbyRoomToNavigation,
  leaveOnlineLobby,
  memberParticipatesInRound,
  startOnlineGame,
  subscribeLobbyRoom,
  updateLobbyMemberDisplayName,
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
  const [room, setRoom] = useState<LobbyRoom | null>(null)
  const [members, setMembers] = useState<LobbyMember[]>([])
  const [lobbyError, setLobbyError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const [guestSessionReady, setGuestSessionReady] = useState(!isSupabaseConfigured)
  const [guestNameEditing, setGuestNameEditing] = useState(false)
  const [guestNameDraft, setGuestNameDraft] = useState('')
  const [guestNameSaving, setGuestNameSaving] = useState(false)
  const launchedRef = useRef(false)
  const membersRef = useRef<LobbyMember[]>([])
  const roomRef = useRef<LobbyRoom | null>(null)

  useEffect(() => {
    membersRef.current = members
  }, [members])

  useEffect(() => {
    roomRef.current = room
  }, [room])

  useEffect(() => {
    launchedRef.current = false
  }, [lobby?.code, user?.id])

  const tryEnterSharedGame = useCallback(
    (nextRoom: LobbyRoom, roster: LobbyMember[]) => {
      if (nextRoom.status !== 'playing' || !nextRoom.locationIds?.length) return
      if (nextRoom.gamePhase === 'finished') {
        launchedRef.current = false
        return
      }
      const me = user ? roster.find((member) => member.userId === user.id) : undefined
      if (me && !memberParticipatesInRound(me, nextRoom.currentRound)) {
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
    [navigate, user],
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
      if (cancelled) return
      setMembers(roster)
      membersRef.current = roster
      tryEnterSharedGame(fetched, roster)
    })()

    const unsubscribe = subscribeLobbyRoom(lobby.code, {
      onRoomUpdate: (nextRoom) => {
        setRoom(nextRoom)
        roomRef.current = nextRoom
        tryEnterSharedGame(nextRoom, membersRef.current)
      },
      onMembersUpdate: (nextMembers) => {
        setMembers(nextMembers)
        membersRef.current = nextMembers
        const latestRoom = roomRef.current
        if (latestRoom?.status === 'playing') {
          tryEnterSharedGame(latestRoom, nextMembers)
        }
      },
    })

    return () => {
      cancelled = true
      unsubscribe()
    }
  }, [lobby?.code, onlineLobby, tryEnterSharedGame])

  if (!lobby?.code) {
    return <Navigate to="/home" replace state={{ joinLobby: true }} />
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
          rejoinFromRound: null,
        },
      ]
    : []

  const roster = onlineLobby ? (members.length > 0 ? members : fallbackPlayers) : fallbackPlayers

  const myRosterEntry = user ? roster.find((member) => member.userId === user.id) : undefined
  const waitingRejoinRound =
    onlineLobby &&
    room?.status === 'playing' &&
    room.gamePhase !== 'finished' &&
    myRosterEntry != null &&
    !memberParticipatesInRound(myRosterEntry, room.currentRound)
  const rejoinRoundLabel = myRosterEntry?.rejoinFromRound != null
    ? myRosterEntry.rejoinFromRound + 1
    : null
  const playerCount = roster.length
  const emptySlots = Math.max(0, MAX_PLAYERS - playerCount)
  const isGuest = Boolean(user && isGuestUser(user))

  function openGuestNameEditor() {
    if (!user) return
    setGuestNameDraft(getDisplayName(user))
    setGuestNameEditing(true)
    setLobbyError(null)
  }

  async function saveGuestDisplayName(event: FormEvent) {
    event.preventDefault()
    if (!lobby?.code || !user || guestNameSaving) return

    setGuestNameSaving(true)
    setLobbyError(null)

    const { name, error: authError } = await updateGuestDisplayName(guestNameDraft)
    if (authError || !name) {
      setLobbyError(authError ?? 'Could not update your name.')
      setGuestNameSaving(false)
      return
    }

    const memberError = await updateLobbyMemberDisplayName(lobby.code, user.id, name)
    if (memberError) {
      setLobbyError(memberError)
      setGuestNameSaving(false)
      return
    }

    const nextRoster = await fetchLobbyMembers(lobby.code)
    setMembers(nextRoster)
    membersRef.current = nextRoster
    setGuestNameEditing(false)
    setGuestNameSaving(false)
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

    tryEnterSharedGame(
      {
        ...(room ?? {
          ...lobby,
          hostId: user?.id ?? '',
          status: 'playing' as const,
          locationIds: null,
          currentRound: 0,
          gamePhase: 'playing' as const,
          currentRoundStartedAt: new Date().toISOString(),
          gameStartedAt: new Date().toISOString(),
        }),
        status: 'playing',
        locationIds,
        currentRoundStartedAt: room?.currentRoundStartedAt ?? new Date().toISOString(),
        gameStartedAt: room?.gameStartedAt ?? new Date().toISOString(),
      },
      roster,
    )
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

        <span className="lobby-room-header__spacer" aria-hidden />
      </header>

      <div className="lobby-room-body">
        <h1 className="lobby-room-title">Lobby</h1>
        <p className="lobby-room-subtitle">Share the lobby code with your friends</p>

        <div className="lobby-code-wrap">
          <p className="lobby-code-label">Lobby code</p>
          <div className="lobby-code-card">
            <span className="lobby-code-text">{code}</span>
          </div>
        </div>

        <div className="lobby-players-panel">
          <p className="lobby-players-count">
            Players <strong>{playerCount}</strong> / {MAX_PLAYERS}
          </p>

          {isGuest && onlineLobby ? (
            <div className="lobby-guest-name">
              {guestNameEditing ? (
                <form
                  className="lobby-guest-name__form"
                  onSubmit={(e) => void saveGuestDisplayName(e)}
                >
                  <input
                    className="lobby-guest-name__input"
                    type="text"
                    value={guestNameDraft}
                    onChange={(event) => setGuestNameDraft(event.target.value)}
                    maxLength={32}
                    autoComplete="nickname"
                    aria-label="Display name"
                    disabled={guestNameSaving}
                    autoFocus
                  />
                  <button
                    type="button"
                    className="lobby-guest-name__cancel"
                    disabled={guestNameSaving}
                    onClick={() => setGuestNameEditing(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="lobby-guest-name__save"
                    disabled={guestNameSaving}
                  >
                    {guestNameSaving ? 'Saving…' : 'Save'}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="lobby-guest-name__pill"
                  onClick={openGuestNameEditor}
                >
                  Change display name
                </button>
              )}
            </div>
          ) : null}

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
        {waitingRejoinRound && rejoinRoundLabel != null ? (
          <p className="sign-in-banner sign-in-banner--info lobby-room-rejoin">
            You&apos;ll jump in at round {rejoinRoundLabel}. The current round continues without
            you.
          </p>
        ) : null}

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
            disabled={
              starting ||
              authLoading ||
              (isSupabaseConfigured && !guestSessionReady) ||
              Boolean(onlineLobby && !room)
            }
            onClick={() => void handleStartGame()}
          >
            <Play size={18} strokeWidth={2} />
            {starting ? 'Starting…' : 'Start Game'}
          </button>
        ) : null}
      </div>
    </main>
  )
}