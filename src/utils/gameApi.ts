import type { User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { getDisplayName } from './auth'
import type { LatLngGuess } from '../components/game/GameGuessMap'
import { normalizeLobbyCode } from './lobby'
import { fetchLobbyRoom } from './lobbyApi'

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
}

export type LobbyGameSync = {
  currentRound: number
  gamePhase: 'playing' | 'finished'
  hostId: string
}

const GAME_POLL_MS = 2500

export async function fetchLobbyGameSync(code: string): Promise<LobbyGameSync | null> {
  const room = await fetchLobbyRoom(code)
  if (!room) return null
  return {
    currentRound: room.currentRound,
    gamePhase: room.gamePhase,
    hostId: room.hostId,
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

  const nextRound = room.currentRound + 1
  const finished = nextRound >= totalRounds
  const supabase = getSupabase()
  const lobbyCode = normalizeLobbyCode(code)
  const { data, error } = await supabase
    .from('lobbies')
    .update({
      current_round: finished ? totalRounds - 1 : nextRound,
      game_phase: finished ? 'finished' : 'playing',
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

export function colorForPlayer(_userId: string, you: boolean, index: number): string {
  if (you) return '#dc2626'
  return PLAYER_GUESS_COLORS[index % PLAYER_GUESS_COLORS.length] ?? '#2563eb'
}