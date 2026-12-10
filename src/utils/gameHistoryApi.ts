import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeLobbyCode } from './lobby'
import {
  fetchGameLeaderboard,
  mergeLeaderboardWithRoster,
} from './gameApi'
import { fetchLobbyMembers, fetchLobbyRoom } from './lobbyApi'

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