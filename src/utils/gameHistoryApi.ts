import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeLobbyCode } from './lobby'
import {
  fetchGameLeaderboard,
  mergeLeaderboardWithRoster,
} from './gameApi'
import { fetchLobbyMembers, fetchLobbyRoom } from './lobbyApi'

export type GameHistoryPlayerRow = {
  userId: string
  displayName: string
  totalPoints: number
  rank: number
}

export type GameHistoryEntry = {
  id: string
  lobbyCode: string
  gameMode: string
  rounds: number
  timeMinutes: number
  finishedAt: string
  players: GameHistoryPlayerRow[]
}

type HistoryRow = {
  id: string
  lobby_code: string
  game_mode: string
  rounds: number
  time_minutes: number
  finished_at: string
}

type PlayerRow = {
  game_history_id: string
  user_id: string
  display_name: string
  total_points: number
  rank: number
}

/** Saves one finished multiplayer match (idempotent per lobby code). */
export async function recordFinishedLobbyGame(code: string): Promise<void> {
  if (!isSupabaseConfigured) return

  const lobbyCode = normalizeLobbyCode(code)
  const room = await fetchLobbyRoom(lobbyCode)
  if (!room || room.gamePhase !== 'finished') return

  const supabase = getSupabase()
  const { data: existing } = await supabase
    .from('game_history')
    .select('id')
    .eq('lobby_code', lobbyCode)
    .maybeSingle()

  if (existing) return

  const board = await fetchGameLeaderboard(lobbyCode)
  const members = await fetchLobbyMembers(lobbyCode)
  const standings = mergeLeaderboardWithRoster(members, board)
  if (standings.length === 0) return

  const { data: created, error: historyError } = await supabase
    .from('game_history')
    .insert({
      lobby_code: lobbyCode,
      game_mode: room.gameMode,
      rounds: room.rounds,
      time_minutes: room.timeMinutes,
      finished_at: new Date().toISOString(),
    })
    .select('id')
    .maybeSingle()

  if (historyError) {
    if (historyError.code === '23505') return
    return
  }
  if (!created?.id) return

  const playerRows = standings.map((player, index) => ({
    game_history_id: created.id as string,
    user_id: player.userId,
    display_name: player.displayName,
    total_points: player.totalPoints,
    rank: index + 1,
  }))

  await supabase.from('game_history_players').insert(playerRows)
}

export async function fetchUserGameHistory(
  userId: string,
  limit = 20,
): Promise<GameHistoryEntry[]> {
  if (!isSupabaseConfigured) return []

  const supabase = getSupabase()
  const { data: membership, error: memberError } = await supabase
    .from('game_history_players')
    .select('game_history_id')
    .eq('user_id', userId)

  if (memberError || !membership?.length) return []

  const gameIds = [...new Set(membership.map((row) => row.game_history_id as string))]

  const { data: histories, error: historyError } = await supabase
    .from('game_history')
    .select('id, lobby_code, game_mode, rounds, time_minutes, finished_at')
    .in('id', gameIds)
    .order('finished_at', { ascending: false })
    .limit(limit)

  if (historyError || !histories?.length) return []

  const limitedIds = histories.map((row) => row.id as string)
  const { data: players, error: playersError } = await supabase
    .from('game_history_players')
    .select('game_history_id, user_id, display_name, total_points, rank')
    .in('game_history_id', limitedIds)
    .order('rank', { ascending: true })

  if (playersError || !players) return []

  const playersByGame = new Map<string, GameHistoryPlayerRow[]>()
  for (const row of players as PlayerRow[]) {
    const list = playersByGame.get(row.game_history_id) ?? []
    list.push({
      userId: row.user_id,
      displayName: row.display_name,
      totalPoints: row.total_points,
      rank: row.rank,
    })
    playersByGame.set(row.game_history_id, list)
  }

  return (histories as HistoryRow[]).map((row) => ({
    id: row.id,
    lobbyCode: row.lobby_code,
    gameMode: row.game_mode,
    rounds: row.rounds,
    timeMinutes: row.time_minutes,
    finishedAt: row.finished_at,
    players: playersByGame.get(row.id) ?? [],
  }))
}