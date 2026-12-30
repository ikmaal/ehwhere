import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { RotatingEarthGlobe } from '../components/RotatingEarthGlobe'
import { VsMatchFaceoff } from '../components/VsMatchFaceoff'
import { useAuth } from '../contexts/AuthContext'
import { getAvatarUrl, getDisplayName, isRegisteredUser } from '../utils/auth'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  allActiveLobbyMembersReady,
  fetchLobbyMembers,
  fetchLobbyRoom,
  lobbyRoomToNavigation,
  setLobbyMemberReady,
  startOnlineGame,
  subscribeLobbyRoom,
  type LobbyRoom,
} from '../utils/lobbyApi'
import {
  lobbyToGameState,
  locationIdsForRoundsAsync,
  saveActiveGame,
} from '../utils/game'
import { clearActiveLobby, saveActiveLobby } from '../utils/lobby'
import { clearActiveGame } from '../utils/game'
import {
  joinVsQueue,
  leaveVsQueue,
  pollQueueStatus,
  pollVsQueueStatus,
  resolveMatchedQueueStatus,
  subscribeVsQueue,
  type VsQueueMatched,
  type VsQueueStatus,
} from '../utils/vsMatchmakingApi'
import {
  RANKED_MATCH_COUNTDOWN_SECONDS,
  RANKED_MATCH_FACEOFF_MS,
  RANKED_ROUNDS,
  RANKED_TIME_MINUTES,
} from '../utils/rankedMatch'
import { formatElapsedWait } from '../utils/formatElapsed'

const matchedBannerUrl = `${import.meta.env.BASE_URL}ehwhere_matched.png`

type Phase = 'joining' | 'waiting' | 'matched' | 'starting' | 'error'

type MatchIntroStage = 'idle' | 'faceoff' | 'countdown' | 'done'

export function VsQueuePage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [phase, setPhase] = useState<Phase>('joining')
  const [, setQueueStatus] = useState<VsQueueStatus>({ status: 'idle', yourElo: 1000 })
  const [error, setError] = useState<string | null>(null)
  const matchRef = useRef<VsQueueMatched | null>(null)
  const inQueueOnlyRef = useRef(true)
  const launchedRef = useRef(false)
  const startingRef = useRef(false)
  const waitStartedAtRef = useRef(Date.now())
  const [waitSeconds, setWaitSeconds] = useState(0)
  const [hostStarting, setHostStarting] = useState(false)
  const [matchIntro, setMatchIntro] = useState<MatchIntroStage>('idle')
  const [countdownSeconds, setCountdownSeconds] = useState(RANKED_MATCH_COUNTDOWN_SECONDS)
  const gameLaunchAllowedRef = useRef(false)
  const pendingPlayingRoomRef = useRef<LobbyRoom | null>(null)

  const enterGame = useCallback(
    (room: LobbyRoom) => {
      if (launchedRef.current || !room.locationIds?.length) return
      if (!gameLaunchAllowedRef.current) {
        pendingPlayingRoomRef.current = room
        return
      }
      launchedRef.current = true
      const navigation = lobbyRoomToNavigation(room)
      saveActiveLobby(navigation)
      const gameState = {
        ...lobbyToGameState(navigation),
        locationIds: room.locationIds,
        matchKind: 'vs' as const,
      }
      saveActiveGame(gameState)
      navigate('/game', { state: gameState })
    },
    [navigate],
  );

  useEffect(() => {
    if (!user || !isSupabaseConfigured) return

    let cancelled = false
    void (async () => {
      const { status, error: joinError } = await joinVsQueue(user)
      if (cancelled) return
      if (joinError) {
        setError(joinError)
        setPhase('error')
        return
      }
      setQueueStatus(status)
      if (status.status === 'matched') {
        matchRef.current = status
        inQueueOnlyRef.current = false
        setPhase('matched')
      } else {
        setPhase('waiting')
      }

      void pollVsQueueStatus(user.id).then((latest) => {
        if (cancelled || latest.status !== 'matched') return
        matchRef.current = latest
        inQueueOnlyRef.current = false
        setQueueStatus(latest)
        setPhase('matched')
      })
    })()

    return () => {
      cancelled = true
      if (inQueueOnlyRef.current) void leaveVsQueue()
    }
  }, [user?.id])

  const isFinding = phase === 'joining' || phase === 'waiting'

  useEffect(() => {
    if (!isFinding) return
    waitStartedAtRef.current = Date.now()
    setWaitSeconds(0)
    const tick = () => {
      setWaitSeconds(Math.floor((Date.now() - waitStartedAtRef.current) / 1000))
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [isFinding])

  useEffect(() => {
    if (!user?.id || !isFinding) return

    let cancelled = false

    const applyStatus = (status: VsQueueStatus) => {
      if (cancelled) return
      if (status.status === 'matched') {
        const matched: VsQueueMatched = status
        inQueueOnlyRef.current = false
        matchRef.current = matched
        setQueueStatus(matched)
        setPhase('matched')
        if (!matched.opponent.userId) {
          void resolveMatchedQueueStatus(matched, user.id).then((enriched) => {
            if (cancelled) return
            matchRef.current = enriched
            setQueueStatus(enriched)
          })
        }
        return
      }
      if (status.status === 'waiting') {
        setQueueStatus(status)
        setPhase((p) => (p === 'joining' ? 'waiting' : p))
      }
    }

    const stopPoll = pollQueueStatus(user.id, applyStatus)
    const stopRealtime = subscribeVsQueue(user.id, applyStatus)

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      void pollVsQueueStatus(user.id).then(applyStatus)
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      cancelled = true
      stopPoll()
      stopRealtime()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [user?.id, isFinding])

  const matchedLobbyCode =
    phase === 'matched' || phase === 'starting' ? matchRef.current?.lobbyCode : null

  useEffect(() => {
    gameLaunchAllowedRef.current = matchIntro === 'done'
    if (matchIntro === 'done' && pendingPlayingRoomRef.current) {
      const room = pendingPlayingRoomRef.current
      pendingPlayingRoomRef.current = null
      enterGame(room)
    }
  }, [enterGame, matchIntro])

  useEffect(() => {
    if (!matchedLobbyCode) {
      setMatchIntro('idle')
      setCountdownSeconds(RANKED_MATCH_COUNTDOWN_SECONDS)
      pendingPlayingRoomRef.current = null
      return
    }

    setMatchIntro('faceoff')
    setCountdownSeconds(RANKED_MATCH_COUNTDOWN_SECONDS)
    pendingPlayingRoomRef.current = null

    const faceoffTimer = window.setTimeout(() => {
      setMatchIntro('countdown')
    }, RANKED_MATCH_FACEOFF_MS)

    return () => window.clearTimeout(faceoffTimer)
  }, [matchedLobbyCode])

  useEffect(() => {
    if (matchIntro !== 'countdown') return

    let remaining = RANKED_MATCH_COUNTDOWN_SECONDS
    setCountdownSeconds(remaining)

    const tick = window.setInterval(() => {
      remaining -= 1
      setCountdownSeconds(Math.max(0, remaining))
      if (remaining <= 0) {
        window.clearInterval(tick)
        setMatchIntro('done')
        setPhase((p) => (p === 'matched' ? 'starting' : p))
      }
    }, 1000)

    return () => window.clearInterval(tick)
  }, [matchIntro])

  useEffect(() => {
    const match = matchRef.current
    if (phase !== 'matched' || !match || !user) return

    saveActiveLobby({
      code: match.lobbyCode,
      gameMode: 'Classic',
      rounds: RANKED_ROUNDS,
      timeMinutes: RANKED_TIME_MINUTES,
      matchKind: 'vs',
    })

    void setLobbyMemberReady(match.lobbyCode, user.id, true)
  }, [phase, user?.id])

  useEffect(() => {
    const match = matchRef.current
    if (phase !== 'matched' && phase !== 'starting' && phase !== 'error') return
    if (matchIntro !== 'done') return
    if (!match || !user) return

    let cancelled = false

    const tryEnterPlayingRoom = async (code: string) => {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (cancelled || launchedRef.current) return
        const room = await fetchLobbyRoom(code)
        if (room?.status === 'playing' && room.locationIds?.length) {
          setError(null)
          setPhase((p) => (p === 'error' ? 'starting' : p))
          enterGame(room)
          return
        }
        await new Promise((r) => window.setTimeout(r, 250))
      }
    }

    const maybeStart = async () => {
      if (startingRef.current || launchedRef.current) return
      const room = await fetchLobbyRoom(match.lobbyCode)
      if (cancelled || !room) return
      if (room.status === 'playing' && room.locationIds?.length) {
        setError(null)
        enterGame(room)
        return
      }

      const isLobbyHost = room.hostId === user.id
      if (!isLobbyHost) return

      const members = await fetchLobbyMembers(match.lobbyCode)
      if (cancelled) return
      if (!allActiveLobbyMembersReady(members, room.hostId)) return

      startingRef.current = true
      setHostStarting(true)
      try {
        let locationIds: string[]
        try {
          locationIds = await locationIdsForRoundsAsync(RANKED_ROUNDS)
        } catch {
          if (cancelled) return
          setError('Could not prepare round locations. Try again.')
          setPhase('error')
          return
        }
        if (cancelled) return

        const startError = await startOnlineGame(match.lobbyCode, user.id, locationIds)
        if (cancelled) return

        if (startError) {
          const roomAfter = await fetchLobbyRoom(match.lobbyCode)
          if (roomAfter?.status === 'playing' && roomAfter.locationIds?.length) {
            setError(null)
            enterGame(roomAfter)
            return
          }
          setError(startError)
          setPhase('error')
          return
        }

        await tryEnterPlayingRoom(match.lobbyCode)
      } finally {
        startingRef.current = false
        setHostStarting(false)
      }
    }

    const unsub = subscribeLobbyRoom(match.lobbyCode, {
      onRoomUpdate: (room) => {
        if (room.status === 'playing' && room.locationIds?.length) {
          setError(null)
          enterGame(room)
        }
      },
      onMembersUpdate: () => {
        void maybeStart()
      },
    })

    void maybeStart()
    const interval = window.setInterval(() => void maybeStart(), 800)

    return () => {
      cancelled = true
      unsub()
      window.clearInterval(interval)
    }
  }, [enterGame, matchIntro, phase, user?.id])

  async function handleCancel() {
    await leaveVsQueue()
    navigate('/vs')
  }

  async function handleRetryQueue() {
    if (!user) return
    setError(null)
    setPhase('joining')
    setHostStarting(false)
    setMatchIntro('idle')
    pendingPlayingRoomRef.current = null
    inQueueOnlyRef.current = true
    matchRef.current = null
    clearActiveGame()
    clearActiveLobby()
    const { status, error: joinError } = await joinVsQueue(user)
    if (joinError) {
      setError(joinError)
      setPhase('error')
      return
    }
    setQueueStatus(status)
    if (status.status === 'matched') {
      matchRef.current = status
      inQueueOnlyRef.current = false
      setPhase('matched')
    } else {
      setPhase('waiting')
    }
  }

  if (!isRegisteredUser(user)) {
    return <Navigate to="/profile/sign-up" replace state={{ from: '/vs/queue' }} />
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="screen screen--vs-queue screen--with-nav">
        <p className="vs-queue__error">Ranked Match requires Supabase configuration.</p>
      </main>
    )
  }

  const matched = matchRef.current
  const showMatchedIntro = (phase === 'matched' || phase === 'starting') && Boolean(matched)

  return (
    <main
      className={`screen screen--vs-queue screen--with-nav${isFinding ? ' screen--ranked-finding' : ''}`}
    >
      {isFinding ? (
        <div className="ranked-finding" aria-busy={phase === 'joining'}>
          <header className="ranked-finding__header">
            <button
              type="button"
              className="ranked-finding__back"
              aria-label="Back"
              onClick={() => void handleCancel()}
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
            <h1 className="ranked-finding__title create-lobby-title">Finding a player</h1>
          </header>

          <div className="ranked-finding__body">
            <RotatingEarthGlobe size={240} />
            <p className="ranked-finding__timer" aria-live="polite">
              {formatElapsedWait(waitSeconds)}
            </p>
            <p className="ranked-finding__hint">Waiting for an opponent…</p>
          </div>

          <button
            type="button"
            className="ranked-finding__cancel"
            onClick={() => void handleCancel()}
          >
            Cancel
          </button>
        </div>
      ) : (
        <header
          className={`create-lobby-header${showMatchedIntro ? ' create-lobby-header--matched' : ''}`}
        >
          <button
            type="button"
            className="create-lobby-back"
            aria-label="Back"
            onClick={() => void handleCancel()}
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
          <h1
            className={`create-lobby-title${showMatchedIntro ? ' create-lobby-title--matched' : ''}`}
          >
            Ranked Match
          </h1>
        </header>
      )}

      {showMatchedIntro && matched ? (
        <section className="vs-queue__matched" aria-live="polite">
          <img
            className="vs-queue__matched-banner"
            src={matchedBannerUrl}
            alt="Matched"
            width={220}
            height={80}
            decoding="async"
          />
          <VsMatchFaceoff
            key={`${matched.lobbyCode}:${matched.opponent.userId}`}
            you={{
              avatarUrl: user ? getAvatarUrl(user) : null,
              displayName: user ? getDisplayName(user) : 'You',
              elo: matched.yourElo,
            }}
            opponent={{
              avatarUrl: matched.opponent.avatarUrl,
              displayName: matched.opponent.displayName,
              elo: matched.opponent.elo,
            }}
          />
          <div
            className="vs-queue__match-status"
            aria-live={matchIntro === 'countdown' ? 'assertive' : 'polite'}
          >
            {matchIntro === 'countdown' && countdownSeconds > 0 ? (
              <span className="vs-queue__countdown-value" key={countdownSeconds}>
                {countdownSeconds}
              </span>
            ) : null}
            <p className="vs-queue__match-status-text create-lobby-title create-lobby-title--matched">
              {matchIntro === 'faceoff'
                ? 'Face off'
                : matchIntro === 'countdown'
                  ? 'Starting in'
                  : phase === 'starting' || hostStarting
                    ? 'Starting game'
                    : 'Getting ready'}
            </p>
          </div>
        </section>
      ) : null}

      {error ? (
        <div className="vs-queue__error-block">
          <p className="vs-queue__error">{error}</p>
          {error.includes('Finish your') ? (
            <p className="vs-queue__error-hint">
              If you already left that game, tap Try again. If it keeps happening, run{' '}
              <code>supabase/fix-vs-queue-stale-lobby.sql</code> in the Supabase SQL Editor once.
            </p>
          ) : null}
          <button type="button" className="vs-queue__cancel" onClick={() => void handleRetryQueue()}>
            Try again
          </button>
        </div>
      ) : null}

    </main>
  )
}
