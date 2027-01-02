import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Crown, MapPin, Pause, Timer } from 'lucide-react'
import 'leaflet/dist/leaflet.css'
import { GameCelebration } from '../components/game/GameCelebration'
import { GameFinalCountdown } from '../components/game/GameFinalCountdown'
import { GameGuessModal } from '../components/game/GameGuessModal'
import { RoundScoreDisplay } from '../components/game/RoundScoreDisplay'
import type { LatLngGuess } from '../components/game/GameGuessMap'
import { GameStreetView } from '../components/game/GameStreetView'
import { UserProfileAvatarTrigger } from '../components/UserProfileAvatarTrigger'
import { UserAvatar } from '../components/UserAvatar'
import { getAvatarUrl, getDisplayName, isRegisteredUser } from '../utils/auth'
import type { SingaporeLocation } from '../data/singaporeLocations'
import { useAuth } from '../contexts/AuthContext'
import { isSupabaseConfigured } from '../lib/supabase'
import {
  distanceMeters,
  formatDistance,
  MAX_POINTS_PER_ROUND,
  scoreRound,
} from '../utils/geo'
import { isTimePressureMode } from '../utils/gameModes'
import {
  advanceLobbyRound,
  allLobbyMembersSubmitted,
  colorForPlayer,
  fetchGameLeaderboard,
  fetchLobbyGameSync,
  fetchPlayerLobbyGuesses,
  fetchRoundGuesses,
  haveLobbyLocationIdsChanged,
  mergeLeaderboardWithRoster,
  mergeRoundReveal,
  rosterUserIds,
  secondsRemainingInRound,
  subscribeLobbyGame,
  submitRoundGuess,
  type LobbyGameSync,
  type PlayerRoundGuess,
  type PlayerTotalScore,
} from '../utils/gameApi'
import {
  clearMemberRejoinRound,
  fetchLobbyMembers,
  markMemberAbsentUntilNextRound,
  memberParticipatesInRound,
  setLobbyMemberInLobby,
  type LobbyMember,
} from '../utils/lobbyApi'
import {
  clearActiveGame,
  loadActiveGame,
  lobbyToGameState,
  resolveRoundLocations,
  saveActiveGame,
  type GameNavigationState,
} from '../utils/game'
import { lobbyRoomToNavigation } from '../utils/lobbyApi'
import { isInsideSingaporePlayArea } from '../utils/singaporeBoundary'
import { recordFinishedLobbyGame } from '../utils/gameHistoryApi'
import { submitSoloLeaderboardScore } from '../utils/soloLeaderboardApi'
import {
  getDailyChallengeDateKey,
  markDailyChallengePlayedLocal,
} from '../utils/dailyChallenge'
import { submitDailyChallengeScore } from '../utils/dailyChallengeApi'
import { roundScoreComment } from '../utils/roundComments'
import { clearActiveLobby, saveActiveLobby } from '../utils/lobby'
import { useRankedPauseOnAppBackground } from '../hooks/useRankedPauseOnAppBackground'
import {
  applyVsElo,
  forfeitVsMatch,
  pauseVsMatch,
  resumeVsMatch,
  type VsEloPlayerResult,
} from '../utils/vsMatchmakingApi'

const FINAL_COUNTDOWN_SEC = 10

type RoundResult = {
  location: SingaporeLocation
  guess: LatLngGuess | null
  distanceM: number
  points: number
  basePoints: number
  speedBonus: number
  comment: string
}

function buildRoundResultFromSubmission(
  location: SingaporeLocation,
  row: PlayerRoundGuess,
): RoundResult {
  const distanceM =
    row.distanceM ??
    (row.guess
      ? distanceMeters(location.lat, location.lng, row.guess.lat, row.guess.lng)
      : Number.POSITIVE_INFINITY)
  return {
    location,
    guess: row.guess,
    distanceM,
    points: row.points,
    basePoints: row.points,
    speedBonus: 0,
    comment: roundScoreComment(row.points, { hadGuess: Boolean(row.guess) }),
  }
}

function useGameConfig(): GameNavigationState | null {
  const location = useLocation()
  return useMemo(() => {
    const fromNav = location.state as GameNavigationState | null | undefined
    if (fromNav?.rounds) {
      saveActiveGame(fromNav)
      return fromNav
    }
    return loadActiveGame()
  }, [location.state])
}

export function GamePage() {
  const navigate = useNavigate()
  const { user, ensureLobbySession } = useAuth()
  const config = useGameConfig()

  const roundLocations = useMemo(() => (config ? resolveRoundLocations(config) : []), [config])
  const isMultiplayer = Boolean(config?.code) && isSupabaseConfigured

  const [roundIndex, setRoundIndex] = useState(0)
  const [totalScore, setTotalScore] = useState(0)
  const [guess, setGuess] = useState<LatLngGuess | null>(null)
  const [guessModalOpen, setGuessModalOpen] = useState(false)
  const [phase, setPhase] = useState<'playing' | 'result' | 'finished'>('playing')
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null)
  const [timeLeft, setTimeLeft] = useState(() => (config?.timeMinutes ?? 3) * 60)
  const [results, setResults] = useState<RoundResult[]>([])
  const [hostId, setHostId] = useState<string | null>(null)
  const [roundGuesses, setRoundGuesses] = useState<
    Awaited<ReturnType<typeof fetchRoundGuesses>>
  >([])
  const [lobbyMembers, setLobbyMembers] = useState<LobbyMember[]>([])
  const [leaderboard, setLeaderboard] = useState<PlayerTotalScore[]>([])
  const [syncError, setSyncError] = useState<string | null>(null)
  const [vsEloChange, setVsEloChange] = useState<VsEloPlayerResult | null>(null)
  const [vsPausedByUserId, setVsPausedByUserId] = useState<string | null>(null)
  const [vsForfeitUserId, setVsForfeitUserId] = useState<string | null>(null)
  const [vsPauseActionPending, setVsPauseActionPending] = useState(false)

  const currentLocation = roundLocations[roundIndex] ?? null
  const isVsMatch = config?.matchKind === 'vs'
  const totalRounds = roundLocations.length
  const guessRef = useRef<LatLngGuess | null>(null)
  const timeLeftRef = useRef(timeLeft)
  const roundEndingRef = useRef(false)
  const roundIndexRef = useRef(roundIndex)
  const historyRecordedRef = useRef(false)
  const soloScoreRecordedRef = useRef(false)
  const dailyScoreRecordedRef = useRef(false)
  const vsEloAppliedRef = useRef(false)
  const configRef = useRef(config)
  const phaseRef = useRef(phase)
  guessRef.current = guess
  timeLeftRef.current = timeLeft
  roundIndexRef.current = roundIndex
  configRef.current = config
  phaseRef.current = phase

  const isVsPaused = Boolean(vsPausedByUserId)
  const isVsPauseInitiator = Boolean(user?.id && vsPausedByUserId === user.id)

  useRankedPauseOnAppBackground({
    enabled: isVsMatch && isMultiplayer,
    lobbyCode: config?.code,
    isFinished: phase === 'finished',
  })

  const timePressure = isTimePressureMode(config?.gameMode ?? '')
  const isHost = !isMultiplayer || (user?.id != null && user.id === hostId)

  const resetForRound = useCallback(
    (nextRoundIndex: number, sync?: LobbyGameSync) => {
      historyRecordedRef.current = false
      roundEndingRef.current = false
      setRoundIndex(nextRoundIndex)
      setGuess(null)
      setGuessModalOpen(false)
      setRoundResult(null)
      setRoundGuesses([])
      const timeMinutes = sync?.timeMinutes ?? config?.timeMinutes ?? 3
      const remaining =
        isMultiplayer && sync
          ? secondsRemainingInRound(sync.currentRoundStartedAt, timeMinutes, {
              currentRound: nextRoundIndex,
              gameStartedAt: sync.gameStartedAt,
              pauseStartedAt: sync.vsPauseStartedAt,
            })
          : timeMinutes * 60
      setTimeLeft(remaining)
      setPhase('playing')
    },
    [config?.timeMinutes, isMultiplayer],
  )

  useEffect(() => {
    if (!isMultiplayer || !config?.code) return
    void ensureLobbySession()
  }, [config?.code, ensureLobbySession, isMultiplayer])

  useEffect(() => {
    if (!isMultiplayer || !config?.code || !user) return

    void setLobbyMemberInLobby(config.code, user.id, false)
  }, [config?.code, isMultiplayer, user?.id])

  useEffect(() => {
    if (!isMultiplayer || !config?.code || !user || roundLocations.length === 0) return

    let cancelled = false

    void (async () => {
      const sync = await fetchLobbyGameSync(config.code!)
      if (cancelled || !sync) return

      setHostId(sync.hostId)
      setVsPausedByUserId(sync.vsPausedByUserId)
      setVsForfeitUserId(sync.vsForfeitUserId)

      if (sync.gamePhase === 'finished') {
        void fetchGameLeaderboard(config.code!).then((board) => {
          void fetchLobbyMembers(config.code!).then((members) => {
            if (cancelled) return
            setLeaderboard(mergeLeaderboardWithRoster(members, board))
            setPhase('finished')
            setGuessModalOpen(false)
          })
        })
        return
      }

      const submissions = await fetchPlayerLobbyGuesses(config.code!, user.id)
      if (cancelled) return

      const activeRound = sync.currentRound
      roundIndexRef.current = activeRound
      setRoundIndex(activeRound)

      const pastResults: RoundResult[] = []
      let score = 0
      for (const row of submissions) {
        if (row.roundIndex >= activeRound) continue
        const location = roundLocations[row.roundIndex]
        if (!location) continue
        pastResults.push(buildRoundResultFromSubmission(location, row))
        score += row.points
      }
      setResults(pastResults)
      setTotalScore(score)

      const currentSubmission = submissions.find((row) => row.roundIndex === activeRound)
      const currentLocationForRound = roundLocations[activeRound]
      if (currentSubmission && currentLocationForRound) {
        roundEndingRef.current = true
        setRoundResult(buildRoundResultFromSubmission(currentLocationForRound, currentSubmission))
        setGuess(currentSubmission.guess)
        setTimeLeft(0)
        setPhase('result')
        setGuessModalOpen(false)
        void fetchRoundGuesses(config.code!, activeRound).then((rows) => {
          if (!cancelled) setRoundGuesses(rows)
        })
        return
      }

      roundEndingRef.current = false
      setRoundResult(null)
      setGuess(null)
      setPhase('playing')
      setTimeLeft(
        secondsRemainingInRound(sync.currentRoundStartedAt, sync.timeMinutes, {
          currentRound: activeRound,
          gameStartedAt: sync.gameStartedAt,
          pauseStartedAt: sync.vsPauseStartedAt,
        }),
      )
    })()

    return () => {
      cancelled = true
    }
  }, [config?.code, config?.timeMinutes, isMultiplayer, roundLocations, user?.id])

  useEffect(() => {
    if (!isMultiplayer || !config?.code) return

    return subscribeLobbyGame(config.code, (sync) => {
      setHostId(sync.hostId)
      setVsPausedByUserId(sync.vsPausedByUserId)
      setVsForfeitUserId(sync.vsForfeitUserId)

      if (isVsMatch && sync.vsPausedByUserId && phaseRef.current === 'playing') {
        const remaining = secondsRemainingInRound(
          sync.currentRoundStartedAt,
          sync.timeMinutes,
          {
            currentRound: sync.currentRound,
            gameStartedAt: sync.gameStartedAt,
            pauseStartedAt: sync.vsPauseStartedAt,
          },
        )
        setTimeLeft(remaining)
      }

      if (sync.gamePhase === 'finished') {
        void fetchGameLeaderboard(config.code!).then((board) => {
          void fetchLobbyMembers(config.code!).then((members) => {
            setLeaderboard(mergeLeaderboardWithRoster(members, board))
            setPhase('finished')
            setGuessModalOpen(false)
          })
        })
        return
      }

      const idsChanged = haveLobbyLocationIdsChanged(
        configRef.current?.locationIds,
        sync.locationIds,
      )
      const rematchWhileOnResults =
        phaseRef.current === 'finished' && sync.gamePhase === 'playing'

      if (sync.locationIds?.length && (idsChanged || rematchWhileOnResults)) {
        const navigation = lobbyRoomToNavigation({
          code: config.code!,
          hostId: sync.hostId,
          gameMode: sync.gameMode,
          rounds: sync.rounds,
          timeMinutes: sync.timeMinutes,
          status: 'playing',
          locationIds: sync.locationIds,
          currentRound: sync.currentRound,
          gamePhase: sync.gamePhase,
          currentRoundStartedAt: sync.currentRoundStartedAt,
          gameStartedAt: sync.gameStartedAt,
        })
        const gameState: GameNavigationState = {
          ...lobbyToGameState(navigation),
          locationIds: sync.locationIds,
        }
        saveActiveGame(gameState)
        navigate('/game', { replace: true, state: gameState })
        return
      }

      if (sync.currentRound !== roundIndexRef.current) {
        resetForRound(sync.currentRound, sync)
      }
    })
  }, [config?.code, isMultiplayer, isVsMatch, navigate, resetForRound])

  useEffect(() => {
    if (!isMultiplayer || !config?.code) return

    const loadMembers = () => {
      void fetchLobbyMembers(config.code!).then(setLobbyMembers)
    }
    loadMembers()
    const timer = window.setInterval(loadMembers, 2500)
    return () => window.clearInterval(timer)
  }, [config?.code, isMultiplayer])

  useEffect(() => {
    if (!isMultiplayer || phase !== 'result' || !config?.code) return

    const loadGuesses = () => {
      void fetchRoundGuesses(config.code!, roundIndex).then(setRoundGuesses)
    }
    loadGuesses()
    const timer = window.setInterval(loadGuesses, 2500)
    return () => window.clearInterval(timer)
  }, [config?.code, isMultiplayer, phase, roundIndex])

  useEffect(() => {
    if (!isMultiplayer || phase !== 'finished' || !config?.code) return
    if (historyRecordedRef.current) return
    historyRecordedRef.current = true
    void recordFinishedLobbyGame(config.code)
  }, [config?.code, isMultiplayer, phase])

  useEffect(() => {
    if (!isVsMatch || phase !== 'finished' || !config?.code || !user) return
    if (vsEloAppliedRef.current) return
    vsEloAppliedRef.current = true
    void applyVsElo(config.code).then(({ result, error }) => {
      if (error) {
        setSyncError(error)
        return
      }
      const mine = result?.players[user.id]
      if (mine) setVsEloChange(mine)
    })
  }, [config?.code, isVsMatch, phase, user])

  useEffect(() => {
    if (isMultiplayer || phase !== 'finished' || !config?.soloRanked) return
    if (!user || !isRegisteredUser(user) || !isSupabaseConfigured) return
    if (soloScoreRecordedRef.current) return
    soloScoreRecordedRef.current = true
    const bestRoundInGame = results.reduce(
      (max, row) => Math.max(max, row.points),
      0,
    )
    const fiveKRoundsInGame = results.filter(
      (row) => row.points >= MAX_POINTS_PER_ROUND,
    ).length
    void submitSoloLeaderboardScore(
      getDisplayName(user),
      totalScore,
      getAvatarUrl(user),
      bestRoundInGame,
      fiveKRoundsInGame,
    )
  }, [config?.soloRanked, isMultiplayer, phase, results, totalScore, user])

  useEffect(() => {
    if (isMultiplayer || phase !== 'finished' || !config?.dailyChallenge) return
    if (!user || !isRegisteredUser(user)) return
    if (dailyScoreRecordedRef.current) return
    dailyScoreRecordedRef.current = true

    const challengeDate = config.dailyChallengeDate ?? getDailyChallengeDateKey()

    if (!isSupabaseConfigured) {
      markDailyChallengePlayedLocal(challengeDate)
      return
    }

    void submitDailyChallengeScore(
      getDisplayName(user),
      totalScore,
      getAvatarUrl(user),
      challengeDate,
    ).then(({ error }) => {
      if (error) setSyncError(error)
      else markDailyChallengePlayedLocal(challengeDate)
    })
  }, [config?.dailyChallenge, config?.dailyChallengeDate, isMultiplayer, phase, totalScore, user])

  useEffect(() => {
    if (!isMultiplayer || phase !== 'finished' || !config?.code) return
    const lobbyCode = config.code
    void fetchGameLeaderboard(lobbyCode).then((board) => {
      void fetchLobbyMembers(lobbyCode).then((members) => {
        setLeaderboard(mergeLeaderboardWithRoster(members, board))
      })
    })
  }, [config?.code, isMultiplayer, phase])

  const finishRound = useCallback(
    (nextGuess: LatLngGuess | null, timeRemainingSec: number) => {
      if (!currentLocation || roundEndingRef.current) return
      roundEndingRef.current = true
      setGuessModalOpen(true)
      const distanceM = nextGuess
        ? distanceMeters(
            currentLocation.lat,
            currentLocation.lng,
            nextGuess.lat,
            nextGuess.lng,
          )
        : Number.POSITIVE_INFINITY
      const scoring = scoreRound(distanceM, {
        timePressure: isTimePressureMode(config?.gameMode ?? ''),
        timeRemainingSec,
        roundDurationSec: (config?.timeMinutes ?? 3) * 60,
        hadGuess: Boolean(nextGuess),
      })
      const result: RoundResult = {
        location: currentLocation,
        guess: nextGuess,
        distanceM,
        points: scoring.points,
        basePoints: scoring.basePoints,
        speedBonus: scoring.speedBonus,
        comment: roundScoreComment(scoring.points, { hadGuess: Boolean(nextGuess) }),
      }
      setRoundResult(result)
      setResults((prev) => [...prev, result])
      setTotalScore((score) => score + scoring.points)
      setPhase('result')

      if (isMultiplayer && config?.code && user) {
        void submitRoundGuess(
          config.code,
          roundIndex,
          user,
          nextGuess,
          scoring.points,
          Number.isFinite(distanceM) ? distanceM : null,
        ).then((error) => {
          if (error) setSyncError(error)
        })
        void fetchRoundGuesses(config.code, roundIndex).then(setRoundGuesses)
      }
    },
    [config?.code, config?.gameMode, config?.timeMinutes, currentLocation, isMultiplayer, roundIndex, user],
  )

  useEffect(() => {
    if (phase !== 'playing' || !config || isMultiplayer) return
    roundEndingRef.current = false
    setGuess(null)
    setGuessModalOpen(false)
    setTimeLeft(config.timeMinutes * 60)
  }, [roundIndex, phase, config, isMultiplayer])

  useEffect(() => {
    if (phase !== 'playing' || isVsPaused) return
    const timer = window.setInterval(() => {
      setTimeLeft((seconds) => {
        if (seconds <= 1) {
          window.clearInterval(timer)
          finishRound(guessRef.current, 0)
          return 0
        }
        return seconds - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [phase, roundIndex, finishRound, isVsPaused])

  const myMember = useMemo(
    () => (user ? lobbyMembers.find((member) => member.userId === user.id) : undefined),
    [lobbyMembers, user],
  )
  const waitingForNextRound =
    Boolean(config) &&
    isMultiplayer &&
    myMember != null &&
    !memberParticipatesInRound(myMember, roundIndex)

  useEffect(() => {
    if (!waitingForNextRound || !config?.code) return
    saveActiveLobby({
      code: config.code,
      gameMode: config.gameMode,
      rounds: config.rounds,
      timeMinutes: config.timeMinutes,
    })
    navigate('/lobby', { replace: true })
  }, [config, navigate, waitingForNextRound])

  useEffect(() => {
    if (
      !isMultiplayer ||
      !config?.code ||
      !user ||
      myMember?.rejoinFromRound == null ||
      roundIndex < myMember.rejoinFromRound
    ) {
      return
    }
    void clearMemberRejoinRound(config.code, user.id).then(() => {
      void fetchLobbyMembers(config.code!).then(setLobbyMembers)
    })
  }, [config?.code, isMultiplayer, myMember?.rejoinFromRound, roundIndex, user])

  const minutes = Math.floor(timeLeft / 60)
  const seconds = String(timeLeft % 60).padStart(2, '0')
  const showFinalCountdown =
    phase === 'playing' && timeLeft > 0 && timeLeft <= FINAL_COUNTDOWN_SEC
  const guessMapOpen = guessModalOpen && phase === 'playing'
  const countdownOnStreet = showFinalCountdown && !guessMapOpen

  const rosterIds = rosterUserIds(lobbyMembers)
  const roundReveal = mergeRoundReveal(lobbyMembers, roundGuesses, roundIndex)

  const memberByUserId = new Map(lobbyMembers.map((member) => [member.userId, member]))

  const playerPins = roundReveal
    .filter((row): row is typeof row & { guess: LatLngGuess } => Boolean(row.guess))
    .map((row) => ({
      userId: row.userId,
      guess: row.guess,
      color: colorForPlayer(row.userId, rosterIds),
      avatarUrl: memberByUserId.get(row.userId)?.avatarUrl ?? null,
    }))

  const myGuessAvatarUrl = user
    ? (getAvatarUrl(user) ?? memberByUserId.get(user.id)?.avatarUrl ?? null)
    : null
  const myGuessPinColor = user ? colorForPlayer(user.id, rosterIds) : '#dc2626'

  const playerResults =
    isMultiplayer && phase === 'result' && roundReveal.length > 0
      ? roundReveal.map((row) => ({
          userId: row.userId,
          displayName: row.displayName,
          points: row.points,
          distanceLabel: row.awayThisRound
            ? 'Away this round'
            : !row.hasSubmitted
              ? 'Still playing…'
              : row.guess
                ? formatDistance(row.distanceM ?? 0)
                : 'No guess — time ran out',
          color: colorForPlayer(row.userId, rosterIds),
          isYou: user?.id === row.userId,
        }))
      : []

  const useMultiReveal = isMultiplayer && phase === 'result' && roundReveal.length > 0

  const allPlayersRoundDone =
    !isMultiplayer || allLobbyMembersSubmitted(lobbyMembers, roundGuesses, roundIndex)
  const playersStillPlaying = roundReveal.filter(
    (row) => !row.awayThisRound && !row.hasSubmitted,
  ).length
  const hostWaitingLabel =
    playersStillPlaying === 1
      ? 'Waiting for 1 player to finish…'
      : `Waiting for ${playersStillPlaying} players to finish…`

  async function handleNextRound() {
    if (isMultiplayer && isHost && !allPlayersRoundDone) return
    setGuessModalOpen(false)
    const isLast = roundIndex >= totalRounds - 1

    if (isMultiplayer && config?.code && user && isHost) {
      const lobbyCode = config.code
      const { error, finished, nextRound } = await advanceLobbyRound(
        lobbyCode,
        user.id,
        totalRounds,
      )
      if (error) {
        setSyncError(error)
        return
      }
      if (finished) {
        const board = await fetchGameLeaderboard(lobbyCode)
        const members = await fetchLobbyMembers(lobbyCode)
        setLeaderboard(mergeLeaderboardWithRoster(members, board))
        setPhase('finished')
        return
      }
      const sync = await fetchLobbyGameSync(lobbyCode)
      resetForRound(nextRound, sync ?? undefined)
      return
    }

    if (isLast) {
      setPhase('finished')
      return
    }
    setRoundIndex((index) => index + 1)
    setGuess(null)
    setRoundResult(null)
    setPhase('playing')
  }

  function handleSubmitGuess() {
    if (!guess || phase !== 'playing') return
    if (!isInsideSingaporePlayArea(guess.lat, guess.lng)) {
      setSyncError('Place your pin inside the Singapore play area.')
      return
    }
    setSyncError(null)
    finishRound(guess, timeLeftRef.current)
  }

  function openGuessModal() {
    if (phase !== 'playing' || isVsPaused) return
    setGuessModalOpen(true)
  }

  const displayWinner = useMemo(() => {
    if (!isVsMatch || !vsForfeitUserId || leaderboard.length < 2) {
      return leaderboard[0] ?? null
    }
    return leaderboard.find((row) => row.userId !== vsForfeitUserId) ?? leaderboard[0] ?? null
  }, [isVsMatch, leaderboard, vsForfeitUserId])

  const opponentMember = useMemo(
    () =>
      user ? lobbyMembers.find((member) => member.userId !== user.id) : undefined,
    [lobbyMembers, user],
  )

  if (!config || totalRounds === 0) {
    if (config?.dailyChallenge) {
      return <Navigate to="/daily" replace />
    }
    return <Navigate to={config?.soloRanked ? '/solo' : '/create-lobby'} replace />
  }

  async function handleRankedResume() {
    if (!config?.code || vsPauseActionPending) return
    setVsPauseActionPending(true)
    const { error } = await resumeVsMatch(config.code)
    setVsPauseActionPending(false)
    if (error) {
      setSyncError(error)
      return
    }
    setSyncError(null)
  }

  async function handleRankedForfeit() {
    if (!config?.code || vsPauseActionPending) return
    setVsPauseActionPending(true)
    const { error } = await forfeitVsMatch(config.code)
    setVsPauseActionPending(false)
    if (error) {
      setSyncError(error)
      return
    }
    setSyncError(null)
  }

  function leaveGame() {
    if (phase === 'finished') {
      clearActiveGame()
      if (isVsMatch) {
        clearActiveLobby()
        navigate('/home')
        return
      }
      navigate('/lobby')
      return
    }

    if (isMultiplayer && config?.code && user) {
      if (isVsMatch) {
        if (isVsPaused) return
        void pauseVsMatch(config.code).then(({ error }) => {
          if (error) setSyncError(error)
        })
        return
      }

      if (phase === 'playing') {
        void markMemberAbsentUntilNextRound(config.code, user.id)
      }

      clearActiveGame()
      const amHost = myMember?.isHost === true || (hostId != null && user.id === hostId)
      if (!amHost) {
        void setLobbyMemberInLobby(config.code, user.id, true)
        clearActiveLobby()
        navigate('/home', { replace: true, state: { stayOnHome: true } })
        return
      }

      saveActiveLobby({
        code: config.code,
        gameMode: config.gameMode,
        rounds: config.rounds,
        timeMinutes: config.timeMinutes,
      })
    }

    navigate('/lobby')
  }

  return (
    <div className="phone phone--game">
      <main className="screen screen--game">
        <header className={`game-hud${phase === 'finished' ? ' game-hud--results' : ''}`}>
          {phase !== 'finished' ? (
            <button
              type="button"
              className="game-hud__btn"
              aria-label={isVsMatch ? 'Pause match' : 'Leave game'}
              onClick={() => leaveGame()}
            >
              {isVsMatch ? (
                <Pause size={20} strokeWidth={2} />
              ) : (
                <ArrowLeft size={20} strokeWidth={2} />
              )}
            </button>
          ) : null}
          <span className="game-hud__round">
            Round {Math.min(roundIndex + 1, totalRounds)} / {totalRounds}
            {timePressure ? <span className="game-hud__mode"> · Time Pressure</span> : null}
          </span>
          <span className="game-hud__score">{totalScore.toLocaleString()} pts</span>
          {phase === 'playing' || phase === 'result' ? (
            <span
              className={`game-hud__timer${phase === 'result' ? ' game-hud__timer--ended' : ''}${showFinalCountdown ? ' game-hud__timer--urgent' : ''}`}
              aria-label={phase === 'result' ? 'Time left when round ended' : undefined}
            >
              <Timer size={16} strokeWidth={2} />
              {minutes}:{seconds}
            </span>
          ) : null}
        </header>

        {syncError ? <p className="game-sync-error">{syncError}</p> : null}

        {phase !== 'finished' && currentLocation ? (
          <div className="game-play">
            <GameStreetView location={currentLocation} viewVariant={roundIndex} />
            {countdownOnStreet ? <GameFinalCountdown seconds={timeLeft} /> : null}
            {phase === 'playing' ? (
              <div className="game-guess-bar">
                <button type="button" className="game-guess-bar__btn" onClick={openGuessModal}>
                  <MapPin size={18} strokeWidth={2} />
                  Guess
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        <GameGuessModal
          key={`round-map-${roundIndex}`}
          mapViewPersistenceKey={`round-${roundIndex}`}
          open={guessModalOpen && phase !== 'finished'}
          countdownSeconds={guessMapOpen && showFinalCountdown ? timeLeft : null}
          guess={phase === 'result' ? (roundResult?.guess ?? null) : guess}
          guessAvatarUrl={myGuessAvatarUrl}
          guessPinColor={myGuessPinColor}
          playerPins={useMultiReveal ? playerPins : []}
          playerResults={playerResults}
          actual={
            phase === 'result' && currentLocation
              ? { lat: currentLocation.lat, lng: currentLocation.lng }
              : null
          }
          onGuess={setGuess}
          onClose={() => setGuessModalOpen(false)}
          onSubmit={handleSubmitGuess}
          readOnly={phase === 'result'}
          roundBasePoints={phase === 'result' && roundResult ? roundResult.basePoints : null}
          roundSpeedBonus={phase === 'result' && roundResult ? roundResult.speedBonus : null}
          roundComment={phase === 'result' && roundResult ? roundResult.comment : null}
          pointsSuffix={
            phase === 'result' && roundResult && useMultiReveal ? '(you)' : null
          }
          distanceLabel={
            phase === 'result' && roundResult && !useMultiReveal
              ? roundResult.guess
                ? formatDistance(roundResult.distanceM)
                : 'No guess — time ran out'
              : null
          }
          locationLabel={phase === 'result' ? roundResult?.location.label : null}
          onNextRound={phase === 'result' && (isHost || !isMultiplayer) ? handleNextRound : undefined}
          nextRoundLabel={roundIndex >= totalRounds - 1 ? 'See results' : 'Next round'}
          waitingForOthers={
            phase === 'result' && isMultiplayer && !isHost && !allPlayersRoundDone
          }
          waitingForHost={
            phase === 'result' &&
            isMultiplayer &&
            !isHost &&
            allPlayersRoundDone
          }
          hostWaitingForPlayers={
            phase === 'result' && isMultiplayer && isHost && !allPlayersRoundDone
          }
          hostWaitingLabel={hostWaitingLabel}
        />

        {phase === 'result' && roundResult && !guessModalOpen ? (
          <div className="game-result-sheet" role="dialog" aria-modal="true">
            <RoundScoreDisplay
              basePoints={roundResult.basePoints}
              speedBonus={roundResult.speedBonus}
              variant="sheet"
            />
            <p className="game-round-comment">{roundResult.comment}</p>
            <p className="game-result-sheet__meta">
              {roundResult.guess
                ? formatDistance(roundResult.distanceM)
                : 'No guess — time ran out'}
            </p>
            <p className="game-result-sheet__label">{roundResult.location.label}</p>
            <button
              type="button"
              className="game-result-sheet__map-btn"
              onClick={() => setGuessModalOpen(true)}
            >
              View on map
            </button>
            {isMultiplayer && !isHost && !allPlayersRoundDone ? (
              <p className="game-guess-modal__waiting-host">
                Waiting for everyone to finish this round…
              </p>
            ) : isMultiplayer && !isHost ? (
              <p className="game-guess-modal__waiting-host">Waiting for the host to continue…</p>
            ) : isMultiplayer && isHost && !allPlayersRoundDone ? (
              <p className="game-guess-modal__waiting-host">{hostWaitingLabel}</p>
            ) : (
              <button type="button" className="game-result-sheet__next" onClick={handleNextRound}>
                {roundIndex >= totalRounds - 1 ? 'See results' : 'Next round'}
              </button>
            )}
          </div>
        ) : null}

        {phase === 'finished' ? <GameCelebration /> : null}

        {phase === 'finished' ? (
          <section className="game-finish">
            <h1 className="game-finish__title">Game over</h1>
            {isMultiplayer && displayWinner ? (
              <>
                {isVsMatch && vsForfeitUserId ? (
                  <p className="game-finish__forfeit-note">
                    {user?.id === vsForfeitUserId
                      ? 'You forfeited this match.'
                      : `${lobbyMembers.find((m) => m.userId === vsForfeitUserId)?.displayName ?? 'Opponent'} forfeited.`}
                  </p>
                ) : null}
                <div className="game-finish__winner-block">
                  <div className="game-finish__winner-avatar-wrap">
                    {user?.id === displayWinner.userId ? (
                      <UserAvatar
                        className="game-finish__winner-avatar"
                        avatarUrl={displayWinner.avatarUrl}
                        iconSize={56}
                      />
                    ) : (
                      <UserProfileAvatarTrigger
                        profile={{
                          userId: displayWinner.userId,
                          displayName: displayWinner.displayName,
                          avatarUrl: displayWinner.avatarUrl ?? null,
                        }}
                        className="game-finish__winner-avatar"
                        iconSize={56}
                      />
                    )}
                    <span className="game-finish__winner-crown" aria-hidden>
                      <Crown size={22} strokeWidth={2} fill="currentColor" />
                    </span>
                  </div>
                  <p className="game-finish__winner">{displayWinner.displayName} wins!</p>
                  <p className="game-finish__score">
                    {displayWinner.totalPoints.toLocaleString()} points
                  </p>
                </div>
                <ul className="game-finish__list game-finish__list--standings">
                  {leaderboard.map((player, index) => (
                    <li
                      key={player.userId}
                      className={index === 0 ? 'game-finish__standing--winner' : undefined}
                    >
                      <span>
                        {index + 1}. {player.displayName}
                        {user?.id === player.userId ? ' (you)' : ''}
                      </span>
                      <span>{player.totalPoints.toLocaleString()} pts</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <>
                <div className="game-finish__winner-block">
                  <UserAvatar
                    className="game-finish__winner-avatar"
                    avatarUrl={user ? getAvatarUrl(user) : null}
                    iconSize={56}
                  />
                  <p className="game-finish__score">{totalScore.toLocaleString()} points</p>
                </div>
                <ul className="game-finish__list">
                  {results.map((result, index) => (
                    <li key={result.location.id}>
                      <span>Round {index + 1}</span>
                      <span>{result.points.toLocaleString()} pts</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {isVsMatch && vsEloChange ? (
              <p
                className={`game-finish__elo${vsEloChange.delta >= 0 ? ' game-finish__elo--up' : ' game-finish__elo--down'}`}
              >
                ELO {vsEloChange.delta >= 0 ? '+' : ''}
                {vsEloChange.delta}{' '}
                <span className="game-finish__elo-detail">
                  ({vsEloChange.old.toLocaleString()} → {vsEloChange.new.toLocaleString()})
                </span>
              </p>
            ) : null}
            {isVsMatch ? (
              <button
                type="button"
                className="game-finish__btn game-finish__btn--primary"
                onClick={() => {
                  clearActiveGame()
                  clearActiveLobby()
                  navigate('/vs/queue')
                }}
              >
                Find another match
              </button>
            ) : config?.code ? (
              <button
                type="button"
                className="game-finish__btn"
                onClick={() => {
                  clearActiveGame()
                  saveActiveLobby({
                    code: config.code!,
                    rounds: config.rounds,
                    timeMinutes: config.timeMinutes,
                    gameMode: config.gameMode,
                  })
                  navigate('/lobby')
                }}
              >
                Back to lobby
              </button>
            ) : config?.dailyChallenge ? (
              <button
                type="button"
                className="game-finish__btn"
                onClick={() => {
                  clearActiveGame()
                  navigate('/daily')
                }}
              >
                Daily Challenge
              </button>
            ) : config?.soloRanked ? (
              <button
                type="button"
                className="game-finish__btn"
                onClick={() => {
                  clearActiveGame()
                  navigate('/solo')
                }}
              >
                Play again
              </button>
            ) : null}
            <button
              type="button"
              className="game-finish__btn game-finish__btn--primary"
              onClick={() => {
                clearActiveGame()
                clearActiveLobby()
                navigate('/home')
              }}
            >
              Home
            </button>
          </section>
        ) : null}

        {isVsMatch && isVsPaused && phase !== 'finished' ? (
          <div className="resume-game-backdrop" role="presentation">
            <div
              className="resume-game-modal vs-pause-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="vs-pause-title"
            >
              <h2 id="vs-pause-title" className="resume-game-modal__title">
                Match paused
              </h2>
              {isVsPauseInitiator ? (
                <>
                  <p className="resume-game-modal__text">
                    Resume playing, or forfeit and lose this ranked match (including ELO).
                  </p>
                  <div className="resume-game-modal__actions">
                    <button
                      type="button"
                      className="resume-game-modal__secondary"
                      disabled={vsPauseActionPending}
                      onClick={() => void handleRankedForfeit()}
                    >
                      Forfeit
                    </button>
                    <button
                      type="button"
                      className="resume-game-modal__primary"
                      disabled={vsPauseActionPending}
                      onClick={() => void handleRankedResume()}
                    >
                      {vsPauseActionPending ? 'Please wait…' : 'Resume'}
                    </button>
                  </div>
                </>
              ) : (
                <p className="resume-game-modal__text">
                  Waiting for{' '}
                  <strong>
                    {opponentMember?.displayName ??
                      lobbyMembers.find((m) => m.userId === vsPausedByUserId)?.displayName ??
                      'your opponent'}
                  </strong>{' '}
                  to resume or forfeit…
                </p>
              )}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  )
}