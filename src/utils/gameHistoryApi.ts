import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { normalizeLobbyCode } from './lobby'
import {
  fetchGameLeaderboard,
  mergeLeaderboardWithRoster,
} from './gameApi'
import { fetchLobbyMembers, fetchLobbyRoom } from './lobbyApi'

const RECORD_RETRY_MS = 400
const RECORD_MAX_ATTEMPTS = 10

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

type RecordAttempt = 'saved' | 'already_saved' | 'retry' | 'unavailable'

async function tryRecordFinishedLobbyGame(lobbyCode: string): Promise<RecordAttempt> {
  const room = await fetchLobbyRoom(lobbyCode)
  if (!room || room.gamePhase !== 'finished') return 'retry'

  const supabase = getSupabase()
  const { data: existing, error: existingError } = await supabase
    .from('game_history')
    .select('id')
    .eq('lobby_code', lobbyCode)
    .maybeSingle()

  if (existingError) {
    if (existingError.code === '42P01') return 'unavailable'
    return 'retry'
  }
  if (existing) return 'already_saved'

  const board = await fetchGameLeaderboard(lobbyCode)
  const members = await fetchLobbyMembers(lobbyCode)
  const standings = mergeLeaderboardWithRoster(members, board)
  if (standings.length === 0) return 'retry'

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
    if (historyError.code === '23505') return 'already_saved'
    if (historyError.code === '42P01') return 'unavailable'
    return 'retry'
  }
  if (!created?.id) return 'retry'

  const playerRows = standings.map((player, index) => ({
    game_history_id: created.id as string,
    user_id: player.userId,
    display_name: player.displayName,
    total_points: player.totalPoints,
    rank: index + 1,
  }))

  const { error: playersError } = await supabase.from('game_history_players').insert(playerRows)
  if (playersError) {
    return 'retry'
  }

  return 'saved'
}

/** Saves one finished multiplayer match (idempotent per lobby code). */
export async function recordFinishedLobbyGame(code: string): Promise<void> {
  if (!isSupabaseConfigured) return

  const lobbyCode = normalizeLobbyCode(code)

  for (let attempt = 0; attempt < RECORD_MAX_ATTEMPTS; attempt += 1) {
    const result = await tryRecordFinishedLobbyGame(lobbyCode)
    if (result === 'saved' || result === 'already_saved' || result === 'unavailable') {
      return
    }
    await wait(RECORD_RETRY_MS)
  }
}