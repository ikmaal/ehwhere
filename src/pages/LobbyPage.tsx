import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Settings,
  MapPin,
  Layers,
  Clock,
  ChevronLeft,
  ChevronRight,
  Play,
  Pencil,
  Check,
} from 'lucide-react'
import {
  formatTimePerRound,
  clearActiveLobby,
  loadActiveLobby,
  saveActiveLobby,
  type LobbyNavigationState,
} from '../utils/lobby'
import { UserProfileAvatarTrigger } from '../components/UserProfileAvatarTrigger'
import { UserAvatar } from '../components/UserAvatar'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName, isGuestUser } from '../utils/auth'
import { updateGuestDisplayName } from '../utils/lobbySession'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  activeLobbyMembers,
  allActiveLobbyMembersReady,
  fetchLobbyMembers,
  fetchLobbyParticipantUserIds,
  fetchLobbyRoom,
  membersStillInGameUi,
  lobbyRoomToNavigation,
  leaveOnlineLobby,
  memberParticipatesInRound,
  setLobbyMemberInLobby,
  setLobbyMemberReady,
  startOnlineGame,
  subscribeLobbyRoom,
  updateLobbyMemberDisplayName,
  updateLobbySettings,
  type LobbyMember,
  type LobbyRoom,
} from '../utils/lobbyApi'
import { locationIdsForRoundsAsync, lobbyToGameState, saveActiveGame } from '../utils/game'
import { createLobbyChatConnection } from '../utils/lobbyChat'
import { GAME_MODE_HINTS, GAME_MODES, type GameMode } from '../utils/gameModes'

const brandIconUrl = `${import.meta.env.BASE_URL}ehwhere_icon.jpg`
const MAX_PLAYERS = 5
const ROUND_OPTIONS = [1, 2, 3, 4, 5] as const
const TIME_OPTIONS = [1, 2, 3, 4, 5] as const
const LOBBY_CHAT_BUBBLE_MS = 5000
const LOBBY_CHAT_MAX_LENGTH = 80
const HOST_TRANSFER_POPUP_MS = 6500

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
  const [readySubmitting, setReadySubmitting] = useState(false)
  const [localReady, setLocalReady] = useState(false)
  const [guestSessionReady, setGuestSessionReady] = useState(!isSupabaseConfigured)
  const [guestNameEditing, setGuestNameEditing] = useState(false)
  const [guestNameDraft, setGuestNameDraft] = useState('')
  const [guestNameSaving, setGuestNameSaving] = useState(false)
  const launchedRef = useRef(false)
  const membersRef = useRef<LobbyMember[]>([])
  const roomRef = useRef<LobbyRoom | null>(null)
  const [chatDraft, setChatDraft] = useState('')
  const [chatBubbles, setChatBubbles] = useState<
    Record<string, { text: string; seq: number }>
  >({})
  const chatBubbleTimersRef = useRef<Map<string, number>>(new Map())
  const chatConnectionRef = useRef<ReturnType<typeof createLobbyChatConnection> | null>(null)
  const hostIdRef = useRef<string | null>(null)
  const hostTrackingReadyRef = useRef(false)
  const hostTransferTimerRef = useRef<number | null>(null)
  const [hostTransferNotice, setHostTransferNotice] = useState<string | null>(null)
  const [settingsEditMode, setSettingsEditMode] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [settingsDraft, setSettingsDraft] = useState({
    gameMode: 'Classic' as GameMode,
    rounds: 5,
    timeMinutes: 3,
  })
  const [settingsModePickerOpen, setSettingsModePickerOpen] = useState(false)

  const dismissHostTransferNotice = useCallback(() => {
    if (hostTransferTimerRef.current != null) {
      window.clearTimeout(hostTransferTimerRef.current)
      hostTransferTimerRef.current = null
    }
    setHostTransferNotice(null)
  }, [])

  const notifyHostTransfer = useCallback(
    (lobbyCode: string, newHostId: string) => {
      const showNotice = (roster: LobbyMember[]) => {
        const newHost = roster.find((member) => member.userId === newHostId)
        const hostName = newHost?.displayName.trim() || 'A player'
        const message =
          user?.id === newHostId
            ? `The host has left the lobby. You're the new host.`
            : `The host has left the lobby. ${hostName} is now the host.`

        dismissHostTransferNotice()
        setHostTransferNotice(message)
        hostTransferTimerRef.current = window.setTimeout(() => {
          setHostTransferNotice(null)
          hostTransferTimerRef.current = null
        }, HOST_TRANSFER_POPUP_MS)
      }

      const cachedHost = membersRef.current.find((member) => member.userId === newHostId)
      if (cachedHost?.displayName.trim()) {
        showNotice(membersRef.current)
        return
      }

      void fetchLobbyMembers(lobbyCode).then((fresh) => {
        membersRef.current = fresh
        setMembers(fresh)
        showNotice(fresh)
      })
    },
    [dismissHostTransferNotice, user?.id],
  )

  const showChatBubble = useCallback((userId: string, text: string) => {
    const trimmed = text.trim().slice(0, LOBBY_CHAT_MAX_LENGTH)
    if (!trimmed) return

    setChatBubbles((previous) => ({
      ...previous,
      [userId]: { text: trimmed, seq: (previous[userId]?.seq ?? 0) + 1 },
    }))

    const existing = chatBubbleTimersRef.current.get(userId)
    if (existing) window.clearTimeout(existing)

    const timer = window.setTimeout(() => {
      setChatBubbles((previous) => {
        if (previous[userId]?.text !== trimmed) return previous
        const next = { ...previous }
        delete next[userId]
        return next
      })
      chatBubbleTimersRef.current.delete(userId)
    }, LOBBY_CHAT_BUBBLE_MS)

    chatBubbleTimersRef.current.set(userId, timer)
  }, [])

  useEffect(() => {
    membersRef.current = members
  }, [members])

  useEffect(() => {
    roomRef.current = room
  }, [room])

  useEffect(() => {
    launchedRef.current = false
    setLocalReady(false)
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

    hostIdRef.current = null
    hostTrackingReadyRef.current = false
    dismissHostTransferNotice()

    let cancelled = false

    void (async () => {
      const fetched = await fetchLobbyRoom(lobby.code)
      if (cancelled) return
      if (!fetched) {
        setLobbyError('Lobby not found. It may have expired.')
        return
      }
      setRoom(fetched)
      hostIdRef.current = fetched.hostId
      hostTrackingReadyRef.current = true
      const roster = await fetchLobbyMembers(lobby.code)
      if (cancelled) return
      setMembers(roster)
      membersRef.current = roster
      tryEnterSharedGame(fetched, roster)
    })()

    const unsubscribe = subscribeLobbyRoom(lobby.code, {
      onRoomUpdate: (nextRoom) => {
        const previousHostId = hostIdRef.current
        if (
          hostTrackingReadyRef.current &&
          previousHostId &&
          previousHostId !== nextRoom.hostId &&
          nextRoom.status === 'waiting'
        ) {
          notifyHostTransfer(lobby.code, nextRoom.hostId)
        }
        hostIdRef.current = nextRoom.hostId
        hostTrackingReadyRef.current = true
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
      dismissHostTransferNotice()
    }
  }, [dismissHostTransferNotice, lobby?.code, notifyHostTransfer, onlineLobby, tryEnterSharedGame])

  useEffect(() => {
    if (!lobby?.code || !onlineLobby || !user) return

    void setLobbyMemberInLobby(lobby.code, user.id, true)
    return () => {
      void setLobbyMemberInLobby(lobby.code, user.id, false)
    }
  }, [lobby?.code, onlineLobby, user])

  useEffect(() => {
    if (!lobby?.code || !onlineLobby) return

    const connection = createLobbyChatConnection(lobby.code, (message) => {
      showChatBubble(message.userId, message.text)
    })
    chatConnectionRef.current = connection

    return () => {
      connection.close()
      chatConnectionRef.current = null
    }
  }, [lobby?.code, onlineLobby, showChatBubble])

  useEffect(() => {
    return () => {
      for (const timer of chatBubbleTimersRef.current.values()) {
        window.clearTimeout(timer)
      }
      chatBubbleTimersRef.current.clear()
    }
  }, [])

  const [rematchParticipantIds, setRematchParticipantIds] = useState<Set<string> | null>(null)

  useEffect(() => {
    if (!lobby?.code || room?.status !== 'playing' || room.gamePhase !== 'finished') {
      setRematchParticipantIds(null)
      return
    }

    let cancelled = false
    void fetchLobbyParticipantUserIds(lobby.code).then((ids) => {
      if (!cancelled) setRematchParticipantIds(ids)
    })

    return () => {
      cancelled = true
    }
  }, [lobby?.code, room?.status, room?.gamePhase])

  const playersStillInGame = useMemo(
    () =>
      membersStillInGameUi(
        members,
        room,
        rematchParticipantIds ?? undefined,
      ),
    [members, room, rematchParticipantIds],
  )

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
          inLobby: true,
          isReady: localReady,
        },
      ]
    : []

  const roster = onlineLobby
    ? members.length > 0
      ? activeLobbyMembers(members)
      : fallbackPlayers
    : fallbackPlayers

  const myRosterEntry = user ? roster.find((member) => member.userId === user.id) : undefined

  const awaitingReadyUp =
    !onlineLobby ||
    room?.status === 'waiting' ||
    (room?.status === 'playing' && room.gamePhase === 'finished')

  const hostUserId = room?.hostId ?? (isHost ? user?.id : null)
  const everyoneReady = onlineLobby
    ? allActiveLobbyMembersReady(roster, hostUserId)
    : true
  const myIsReady = onlineLobby
    ? Boolean(myRosterEntry?.isReady)
    : localReady
  const notReadyCount = roster.filter(
    (player) => player.userId !== hostUserId && !player.isReady,
  ).length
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

  const canEditLobbySettings =
    isHost &&
    awaitingReadyUp &&
    playersStillInGame.length === 0 &&
    room?.matchKind !== 'vs'

  const roundDraftIndex = ROUND_OPTIONS.indexOf(
    settingsDraft.rounds as (typeof ROUND_OPTIONS)[number],
  )
  const safeRoundDraftIndex = roundDraftIndex === -1 ? 0 : roundDraftIndex
  const timeDraftIndex = TIME_OPTIONS.indexOf(
    settingsDraft.timeMinutes as (typeof TIME_OPTIONS)[number],
  )
  const safeTimeDraftIndex = timeDraftIndex === -1 ? 0 : timeDraftIndex

  function beginSettingsEdit() {
    setSettingsDraft({
      gameMode: (gameMode as GameMode) || 'Classic',
      rounds,
      timeMinutes,
    })
    setSettingsEditMode(true)
    setLobbyError(null)
  }

  function cancelSettingsEdit() {
    setSettingsEditMode(false)
    setSettingsModePickerOpen(false)
  }

  async function saveSettingsEdit() {
    if (!lobby?.code || settingsSaving) return

    setSettingsSaving(true)
    setLobbyError(null)

    const nextSettings = {
      gameMode: settingsDraft.gameMode,
      rounds: settingsDraft.rounds,
      timeMinutes: settingsDraft.timeMinutes,
    }

    if (onlineLobby && user) {
      const { room: updated, error } = await updateLobbySettings(
        lobby.code,
        user.id,
        nextSettings,
      )
      setSettingsSaving(false)
      if (error) {
        setLobbyError(error)
        return
      }
      if (updated) {
        setRoom(updated)
        const navigation = lobbyRoomToNavigation(updated)
        saveActiveLobby(navigation)
        navigate('/lobby', { replace: true, state: navigation })
      }
    } else {
      const navigation: LobbyNavigationState = { code: lobby.code, ...nextSettings }
      saveActiveLobby(navigation)
      navigate('/lobby', { replace: true, state: navigation })
      setSettingsSaving(false)
    }

    setSettingsEditMode(false)
    setSettingsModePickerOpen(false)
  }

  function changeSettingsRounds(delta: number) {
    const nextIndex = Math.min(
      ROUND_OPTIONS.length - 1,
      Math.max(0, safeRoundDraftIndex + delta),
    )
    setSettingsDraft((prev) => ({ ...prev, rounds: ROUND_OPTIONS[nextIndex]! }))
  }

  function changeSettingsTime(delta: number) {
    const nextIndex = Math.min(
      TIME_OPTIONS.length - 1,
      Math.max(0, safeTimeDraftIndex + delta),
    )
    setSettingsDraft((prev) => ({ ...prev, timeMinutes: TIME_OPTIONS[nextIndex]! }))
  }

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

  function handleLobbyChatSubmit(event: FormEvent) {
    event.preventDefault()
    if (!user) return

    const trimmed = chatDraft.trim().slice(0, LOBBY_CHAT_MAX_LENGTH)
    if (!trimmed) return

    setChatDraft('')
    showChatBubble(user.id, trimmed)

    if (onlineLobby && lobby?.code) {
      chatConnectionRef.current?.send({
        id: crypto.randomUUID(),
        userId: user.id,
        text: trimmed,
      })
    }
  }

  async function handleSetReady(nextReady: boolean) {
    if (!lobby || !user || readySubmitting || isHost) return
    if (!awaitingReadyUp) return
    if (myIsReady === nextReady) return

    if (!onlineLobby) {
      setLocalReady(nextReady)
      return
    }

    setReadySubmitting(true)
    setLobbyError(null)
    const error = await setLobbyMemberReady(lobby.code, user.id, nextReady)
    setReadySubmitting(false)
    if (error) {
      if (error.toLowerCase().includes('is_ready')) {
        setLobbyError(
          'Ready-up requires a one-time Supabase update. Run supabase/lobby-member-ready.sql in the SQL Editor.',
        )
      } else {
        setLobbyError(error)
      }
      return
    }
    const nextRoster = await fetchLobbyMembers(lobby.code)
    setMembers(nextRoster)
    membersRef.current = nextRoster
  }

  async function handleStartGame() {
    if (!lobby || !isHost || starting) return
    if (awaitingReadyUp && !everyoneReady) return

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
      {hostTransferNotice ? (
        <div
          className="lobby-host-transfer-popover"
          role="alertdialog"
          aria-live="assertive"
          aria-label="Host change"
        >
          <div className="lobby-host-transfer-popover__card">
            <p className="lobby-host-transfer-popover__text">{hostTransferNotice}</p>
            <button
              type="button"
              className="lobby-host-transfer-popover__dismiss"
              onClick={dismissHostTransferNotice}
            >
              OK
            </button>
          </div>
        </div>
      ) : null}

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
          <span className="lobby-code-label">Lobby Code</span>
          <span className="lobby-code-text">{code}</span>
        </div>

        <div className="lobby-players-panel">
          <ul className="lobby-players">
            {roster.map((player) => (
              <li key={player.userId} className="lobby-player">
                <div className="lobby-player__avatar-wrap">
                  {chatBubbles[player.userId] ? (
                    <span
                      key={chatBubbles[player.userId].seq}
                      className="lobby-player__bubble"
                      role="status"
                    >
                      {chatBubbles[player.userId].text}
                    </span>
                  ) : null}
                  {user?.id === player.userId ? (
                    <UserAvatar
                      className="lobby-player__avatar lobby-player__avatar--photo"
                      avatarUrl={player.avatarUrl}
                      useIconFallback={!player.avatarUrl}
                      iconSize={24}
                    />
                  ) : (
                    <UserProfileAvatarTrigger
                      profile={{
                        userId: player.userId,
                        displayName: player.displayName,
                        avatarUrl: player.avatarUrl,
                      }}
                      className="lobby-player__avatar lobby-player__avatar--photo"
                      useIconFallback={!player.avatarUrl}
                      iconSize={24}
                    />
                  )}
                  {room && player.userId === room.hostId ? (
                    <span className="lobby-player__badge">Host</span>
                  ) : null}
                </div>
                <span className="lobby-player__name">{player.displayName}</span>
                {awaitingReadyUp ? (
                  <span
                    className={
                      player.userId === hostUserId || player.isReady
                        ? 'lobby-player__ready lobby-player__ready--on'
                        : 'lobby-player__ready lobby-player__ready--off'
                    }
                  >
                    {player.userId === hostUserId || player.isReady ? 'Ready' : 'Not ready'}
                  </span>
                ) : null}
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

          <div className="lobby-players-footer">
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
            <p className="lobby-players-count">
              Players <strong>{playerCount}</strong> / {MAX_PLAYERS}
            </p>
          </div>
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

        {isHost && onlineLobby && playersStillInGame.length > 0 ? (
          <p className="sign-in-banner sign-in-banner--info lobby-room-waiting">
            {playersStillInGame.length === 1
              ? '1 player is still in the game. Start when everyone is back in the lobby.'
              : `${playersStillInGame.length} players are still in the game. Start when everyone is back in the lobby.`}
          </p>
        ) : null}

        {awaitingReadyUp && isHost && onlineLobby && playersStillInGame.length === 0 && !everyoneReady ? (
          <p className="lobby-ready-wait">
            {notReadyCount === 1
              ? 'Waiting for 1 player'
              : `Waiting for ${notReadyCount} players`}
          </p>
        ) : null}

        <section
          className={`lobby-settings-card${settingsEditMode ? ' lobby-settings-card--editing' : ''}`}
          aria-label="Lobby settings"
        >
          <div className="lobby-settings-card__head">
            <div className="lobby-settings-card__head-title">
              <Settings size={18} strokeWidth={2} />
              <span>Lobby Settings</span>
            </div>
            {canEditLobbySettings ? (
              settingsEditMode ? (
                <button
                  type="button"
                  className="lobby-settings-card__edit-btn"
                  disabled={settingsSaving}
                  aria-label={settingsSaving ? 'Saving settings' : 'Save settings'}
                  onClick={() => void saveSettingsEdit()}
                >
                  <Check size={17} strokeWidth={2.25} />
                </button>
              ) : (
                <button
                  type="button"
                  className="lobby-settings-card__edit-btn"
                  aria-label="Edit lobby settings"
                  onClick={beginSettingsEdit}
                >
                  <Pencil size={16} strokeWidth={2} />
                </button>
              )
            ) : null}
          </div>

          {settingsEditMode ? (
            <>
              <button
                type="button"
                className="lobby-settings-row lobby-settings-row--button"
                onClick={() => setSettingsModePickerOpen(true)}
              >
                <MapPin size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Game Mode</span>
                <span className="lobby-settings-row__value">
                  {settingsDraft.gameMode}
                  <ChevronRight size={16} strokeWidth={2} />
                </span>
              </button>
              <div className="lobby-settings-row lobby-settings-row--stepper">
                <Layers size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Rounds</span>
                <div className="lobby-settings-row__stepper">
                  <button
                    type="button"
                    className="lobby-settings-row__step-btn"
                    aria-label="Fewer rounds"
                    disabled={safeRoundDraftIndex <= 0}
                    onClick={() => changeSettingsRounds(-1)}
                  >
                    <ChevronLeft size={18} strokeWidth={2.25} />
                  </button>
                  <span className="lobby-settings-row__step-value">{settingsDraft.rounds}</span>
                  <button
                    type="button"
                    className="lobby-settings-row__step-btn"
                    aria-label="More rounds"
                    disabled={safeRoundDraftIndex >= ROUND_OPTIONS.length - 1}
                    onClick={() => changeSettingsRounds(1)}
                  >
                    <ChevronRight size={18} strokeWidth={2.25} />
                  </button>
                </div>
              </div>
              <div className="lobby-settings-row lobby-settings-row--last lobby-settings-row--stepper">
                <Clock size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Time per Round</span>
                <div className="lobby-settings-row__stepper">
                  <button
                    type="button"
                    className="lobby-settings-row__step-btn"
                    aria-label="Less time per round"
                    disabled={safeTimeDraftIndex <= 0}
                    onClick={() => changeSettingsTime(-1)}
                  >
                    <ChevronLeft size={18} strokeWidth={2.25} />
                  </button>
                  <span className="lobby-settings-row__step-value">
                    {formatTimePerRound(settingsDraft.timeMinutes)}
                  </span>
                  <button
                    type="button"
                    className="lobby-settings-row__step-btn"
                    aria-label="More time per round"
                    disabled={safeTimeDraftIndex >= TIME_OPTIONS.length - 1}
                    onClick={() => changeSettingsTime(1)}
                  >
                    <ChevronRight size={18} strokeWidth={2.25} />
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="lobby-settings-cancel"
                disabled={settingsSaving}
                onClick={cancelSettingsEdit}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <div className="lobby-settings-row">
                <MapPin size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Game Mode</span>
                <span className="lobby-settings-row__value">{gameMode}</span>
              </div>
              <div className="lobby-settings-row">
                <Layers size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Rounds</span>
                <span className="lobby-settings-row__value">{rounds}</span>
              </div>
              <div className="lobby-settings-row lobby-settings-row--last">
                <Clock size={18} strokeWidth={2} aria-hidden />
                <span className="lobby-settings-row__label">Time per Round</span>
                <span className="lobby-settings-row__value">
                  {formatTimePerRound(timeMinutes)}
                </span>
              </div>
            </>
          )}
        </section>

        <form className="lobby-chat" onSubmit={handleLobbyChatSubmit}>
          <input
            className="lobby-chat__input"
            type="text"
            value={chatDraft}
            onChange={(event) => setChatDraft(event.target.value)}
            placeholder="Say something to the lobby…"
            maxLength={LOBBY_CHAT_MAX_LENGTH}
            autoComplete="off"
            aria-label="Lobby chat message"
            disabled={!user}
          />
          <button
            type="submit"
            className="lobby-chat__send"
            disabled={!user || !chatDraft.trim()}
          >
            Enter
          </button>
        </form>

        {awaitingReadyUp && user && !isHost && !myIsReady ? (
          <button
            type="button"
            className="lobby-ready"
            disabled={readySubmitting || authLoading || (isSupabaseConfigured && !guestSessionReady)}
            onClick={() => void handleSetReady(true)}
          >
            {readySubmitting ? 'Updating…' : "I'm Ready"}
          </button>
        ) : null}

        {awaitingReadyUp && user && !isHost && myIsReady ? (
          <>
            <p className="lobby-ready-status">You&apos;re ready — waiting for the host to start.</p>
            <button
              type="button"
              className="lobby-ready lobby-ready--cancel"
              disabled={readySubmitting || authLoading || (isSupabaseConfigured && !guestSessionReady)}
              onClick={() => void handleSetReady(false)}
            >
              {readySubmitting ? 'Updating…' : 'Not Ready'}
            </button>
          </>
        ) : null}

        {isHost ? (
          <button
            type="button"
            className="lobby-start"
            disabled={
              starting ||
              authLoading ||
              (isSupabaseConfigured && !guestSessionReady) ||
              Boolean(onlineLobby && !room) ||
              Boolean(onlineLobby && playersStillInGame.length > 0) ||
              Boolean(awaitingReadyUp && !everyoneReady)
            }
            onClick={() => void handleStartGame()}
          >
            <Play size={18} strokeWidth={2} />
            {starting ? 'Starting…' : 'Start Game'}
          </button>
        ) : null}
      </div>

      {settingsModePickerOpen ? (
        <div
          className="lobby-picker-backdrop"
          role="presentation"
          onClick={() => setSettingsModePickerOpen(false)}
        >
          <div
            className="lobby-picker"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lobby-settings-picker-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="lobby-settings-picker-title" className="lobby-picker__title">
              Game Mode
            </h2>
            <ul className="lobby-picker__list">
              {GAME_MODES.map((mode) => {
                const selected = settingsDraft.gameMode === mode
                return (
                  <li key={mode}>
                    <button
                      type="button"
                      className={`lobby-picker__item${selected ? ' lobby-picker__item--selected' : ''}`}
                      onClick={() => {
                        setSettingsDraft((prev) => ({ ...prev, gameMode: mode }))
                        setSettingsModePickerOpen(false)
                      }}
                    >
                      <span className="lobby-picker__item-text">
                        <span>{mode}</span>
                        <span className="lobby-picker__item-hint">{GAME_MODE_HINTS[mode]}</span>
                      </span>
                      {selected ? <Check size={18} strokeWidth={2.5} /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </main>
  )
}