import type { User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { getDisplayName } from './auth'
import type { LatLngGuess } from '../components/game/GameGuessMap'
import { normalizeLobbyCode } from './lobby'
import {
  fetchLobbyMembers,
  fetchLobbyRoom,
  memberParticipatesInRound,
  type LobbyMember,
} from './lobbyApi'

export type RoundGuessRow = {
  userId: string
  displayName: string
  guess: LatLngGuess | null
  points: number
  distanceM: number | null
}

export type PlayerTotalScore = {
  userId: string
  displayName: string
  totalPoints: number
  roundPoints: number[]
  avatarUrl?: string | null
}

export type LobbyGameSync = {
  currentRound: number
  gamePhase: 'playing' | 'finished'
  hostId: string
  timeMinutes: number
  currentRoundStartedAt: string | null
  /** Game start time; fallback for round 0 if current_round_started_at is missing. */
  gameStartedAt: string | null
  locationIds: string[] | null
  gameMode: string
  rounds: number
  vsPausedByUserId: string | null
  vsPauseStartedAt: string | null
  vsForfeitUserId: string | null
}

const EMPTY_VS_SYNC = {
  vsPausedByUserId: null,
  vsPauseStartedAt: null,
  vsForfeitUserId: null,
} as const

export function haveLobbyLocationIdsChanged(
  previous: readonly string[] | undefined,
  next: readonly string[] | null | undefined,
): boolean {
  if (!next?.length) return false
  if (!previous?.length) return true
  if (previous.length !== next.length) return true
  return previous.some((id, index) => id !== next[index])
}

export function secondsRemainingInRound(
  roundStartedAt: string | null,
  timeMinutes: number,
  options?: {
    currentRound?: number
    gameStartedAt?: string | null
    /** When set, elapsed time stops increasing (ranked pause). */
    pauseStartedAt?: string | null
  },
): number {
  const durationSec = Math.max(1, timeMinutes) * 60
  let iso = roundStartedAt
  if (!iso && options?.currentRound === 0 && options.gameStartedAt) {
    iso = options.gameStartedAt
  }
  if (!iso) return durationSec

  const startedMs = Date.parse(iso)
  if (!Number.isFinite(startedMs)) return durationSec

  const pauseMs = options?.pauseStartedAt ? Date.parse(options.pauseStartedAt) : Number.NaN
  const endMs =
    Number.isFinite(pauseMs) && pauseMs > startedMs ? pauseMs : Date.now()

  const elapsedSec = Math.floor((endMs - startedMs) / 1000)
  return Math.max(0, durationSec - elapsedSec)
}

const GAME_POLL_MS = 2500

export async function fetchLobbyGameSync(code: string): Promise<LobbyGameSync | null> {
  const room = await fetchLobbyRoom(code)
  if (!room) return null
  return {
    currentRound: room.currentRound,
    gamePhase: room.gamePhase,
    hostId: room.hostId,
    timeMinutes: room.timeMinutes,
    currentRoundStartedAt: room.currentRoundStartedAt,
    gameStartedAt: room.gameStartedAt,
    locationIds: room.locationIds,
    gameMode: room.gameMode,
    rounds: room.rounds,
    vsPausedByUserId: room.vsPausedByUserId ?? EMPTY_VS_SYNC.vsPausedByUserId,
    vsPauseStartedAt: room.vsPauseStartedAt ?? EMPTY_VS_SYNC.vsPauseStartedAt,
    vsForfeitUserId: room.vsForfeitUserId ?? EMPTY_VS_SYNC.vsForfeitUserId,
  }
}

export async function submitRoundGuess(
  code: string,
  roundIndex: number,
  user: User,
  guess: LatLngGuess | null,
  points: number,
  distanceM: number | null,
): Promise<string | null> {
  if (!isSupabaseConfigured) return null
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const { error } = await supabase.from('lobby_round_guesses').upsert(
    {
      lobby_code: lobbyCode,
      round_index: roundIndex,
      user_id: user.id,
      display_name: getDisplayName(user),
      guess_lat: guess?.lat ?? null,
      guess_lng: guess?.lng ?? null,
      points,
      distance_m: distanceM,
      submitted_at: new Date().toISOString(),
    },
    { onConflict: 'lobby_code,round_index,user_id' },
  )
  return error?.message ?? null
}

export type PlayerRoundGuess = {
  roundIndex: number
  guess: LatLngGuess | null
  points: number
  distanceM: number | null
}

export async function fetchPlayerLobbyGuesses(
  code: string,
  userId: string,
): Promise<PlayerRoundGuess[]> {
  if (!isSupabaseConfigured) return []
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobby_round_guesses')
    .select('round_index, guess_lat, guess_lng, points, distance_m')
    .eq('lobby_code', lobbyCode)
    .eq('user_id', userId)
    .order('round_index', { ascending: true })

  if (error || !data) return []
  return data.map((row) => ({
    roundIndex: row.round_index as number,
    guess:
      row.guess_lat != null && row.guess_lng != null
        ? { lat: row.guess_lat as number, lng: row.guess_lng as number }
        : null,
    points: (row.points as number) ?? 0,
    distanceM: (row.distance_m as number | null) ?? null,
  }))
}

export async function fetchRoundGuesses(
  code: string,
  roundIndex: number,
): Promise<RoundGuessRow[]> {
  if (!isSupabaseConfigured) return []
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobby_round_guesses')
    .select('user_id, display_name, guess_lat, guess_lng, points, distance_m')
    .eq('lobby_code', lobbyCode)
    .eq('round_index', roundIndex)
    .order('points', { ascending: false })

  if (error || !data) return []
  return data.map((row) => ({
    userId: row.user_id as string,
    displayName: row.display_name as string,
    guess:
      row.guess_lat != null && row.guess_lng != null
        ? { lat: row.guess_lat as number, lng: row.guess_lng as number }
        : null,
    points: (row.points as number) ?? 0,
    distanceM: (row.distance_m as number | null) ?? null,
  }))
}

export async function advanceLobbyRound(
  code: string,
  hostUserId: string,
  totalRounds: number,
): Promise<{ nextRound: number; finished: boolean; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { nextRound: 0, finished: false, error: 'Supabase is not configured.' }
  }
  const room = await fetchLobbyRoom(code)
  if (!room) return { nextRound: 0, finished: false, error: 'Lobby not found.' }
  if (room.hostId !== hostUserId) {
    return { nextRound: room.currentRound, finished: false, error: 'Only the host can advance.' }
  }

  const members = await fetchLobbyMembers(code)
  const guesses = await fetchRoundGuesses(code, room.currentRound)
  if (!allLobbyMembersSubmitted(members, guesses, room.currentRound)) {
    return {
      nextRound: room.currentRound,
      finished: false,
      error: 'Not everyone has finished this round yet.',
    }
  }

  const nextRound = room.currentRound + 1
  const finished = nextRound >= totalRounds
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const roundStartedAt = new Date().toISOString()
  const { data, error } = await supabase
    .from('lobbies')
    .update({
      current_round: finished ? totalRounds - 1 : nextRound,
      game_phase: finished ? 'finished' : 'playing',
      ...(finished ? {} : { current_round_started_at: roundStartedAt }),
    })
    .eq('code', lobbyCode)
    .eq('host_id', hostUserId)
    .select('current_round, game_phase')
    .maybeSingle()

  if (error) return { nextRound: room.currentRound, finished: false, error: error.message }
  if (!data) {
    return { nextRound: room.currentRound, finished: false, error: 'Could not advance the round.' }
  }

  return {
    nextRound: data.current_round as number,
    finished: (data.game_phase as string) === 'finished',
    error: null,
  }
}

export async function fetchGameLeaderboard(code: string): Promise<PlayerTotalScore[]> {
  if (!isSupabaseConfigured) return []
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobby_round_guesses')
    .select('user_id, display_name, round_index, points')
    .eq('lobby_code', lobbyCode)
    .order('round_index', { ascending: true })

  if (error || !data) return []

  const byUser = new Map<string, PlayerTotalScore>()
  for (const row of data) {
    const userId = row.user_id as string
    const roundIndex = row.round_index as number
    const points = (row.points as number) ?? 0
    let entry = byUser.get(userId)
    if (!entry) {
      entry = {
        userId,
        displayName: row.display_name as string,
        totalPoints: 0,
        roundPoints: [],
      }
      byUser.set(userId, entry)
    }
    entry.roundPoints[roundIndex] = points
    entry.totalPoints += points
  }

  return [...byUser.values()].sort((a, b) => b.totalPoints - a.totalPoints)
}

export function mergeLeaderboardWithRoster(
  members: readonly { userId: string; displayName: string; avatarUrl?: string | null }[],
  board: readonly PlayerTotalScore[],
): PlayerTotalScore[] {
  const byUser = new Map(board.map((row) => [row.userId, row]))
  return members
    .map((member) => {
      const existing = byUser.get(member.userId)
      const avatarUrl = member.avatarUrl ?? existing?.avatarUrl ?? null
      if (existing) {
        return { ...existing, avatarUrl }
      }
      return {
        userId: member.userId,
        displayName: member.displayName,
        totalPoints: 0,
        roundPoints: [],
        avatarUrl,
      }
    })
    .sort((a, b) => b.totalPoints - a.totalPoints)
}

export function subscribeLobbyGame(
  code: string,
  onSync: (sync: LobbyGameSync) => void,
): () => void {
  if (!isSupabaseConfigured) return () => undefined

  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)

  const refresh = () => {
    void fetchLobbyGameSync(lobbyCode).then((sync) => {
      if (sync) onSync(sync)
    })
  }

  const channel = supabase
    .channel(`game:${lobbyCode}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'lobbies', filter: `code=eq.${lobbyCode}` },
      () => refresh(),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'lobby_round_guesses',
        filter: `lobby_code=eq.${lobbyCode}`,
      },
      () => refresh(),
    )
    .subscribe()

  refresh()
  const pollTimer = window.setInterval(refresh, GAME_POLL_MS)

  return () => {
    window.clearInterval(pollTimer)
    void supabase.removeChannel(channel)
  }
}

export const PLAYER_GUESS_COLORS = [
  '#2563eb',
  '#9333ea',
  '#ea580c',
  '#0891b2',
  '#db2777',
] as const

/** Uses fetchLobbyMembers order (host first, then joined_at). */
export function rosterUserIds(members: readonly { userId: string }[]): string[] {
  return members.map((member) => member.userId)
}

export function colorForPlayer(userId: string, rosterIds: readonly string[]): string {
  const index = rosterIds.indexOf(userId)
  const slot = index >= 0 ? index : 0
  return PLAYER_GUESS_COLORS[slot % PLAYER_GUESS_COLORS.length] ?? '#2563eb'
}

export type RoundRevealRow = {
  userId: string
  displayName: string
  guess: LatLngGuess | null
  points: number
  distanceM: number | null
  hasSubmitted: boolean
  awayThisRound: boolean
}

/** One row per lobby member; merges in round guesses when present. */
export function allLobbyMembersSubmitted(
  members: readonly Pick<LobbyMember, 'userId' | 'rejoinFromRound'>[],
  guesses: readonly RoundGuessRow[],
  roundIndex: number,
): boolean {
  const active = members.filter((member) => memberParticipatesInRound(member, roundIndex))
  if (active.length === 0) return false
  const submitted = new Set(guesses.map((row) => row.userId))
  return active.every((member) => submitted.has(member.userId))
}

export function mergeRoundReveal(
  members: readonly Pick<LobbyMember, 'userId' | 'displayName' | 'rejoinFromRound'>[],
  guesses: readonly RoundGuessRow[],
  roundIndex: number,
): RoundRevealRow[] {
  const guessByUser = new Map(guesses.map((row) => [row.userId, row]))

  return members.map((member) => {
    const row = guessByUser.get(member.userId)
    const awayThisRound = !memberParticipatesInRound(member, roundIndex)
    return {
      userId: member.userId,
      displayName: member.displayName,
      guess: row?.guess ?? null,
      points: row?.points ?? 0,
      distanceM: row?.distanceM ?? null,
      hasSubmitted: awayThisRound || row != null,
      awayThisRound,
    }
  })
}