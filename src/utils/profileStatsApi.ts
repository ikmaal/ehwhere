import { getSupabase, isSupabaseConfigured } from '../lib/supabase'

export type SoloProfileStats = {
  gamesPlayed: number
  bestScore: number
}

export type MultiplayerProfileStats = {
  gamesPlayed: number
  wins: number
}

const EMPTY_SOLO: SoloProfileStats = { gamesPlayed: 0, bestScore: 0 }
const EMPTY_MULTI: MultiplayerProfileStats = { gamesPlayed: 0, wins: 0 }

export function formatWinRate(wins: number, gamesPlayed: number): string {
  if (gamesPlayed <= 0) return '0%'
  const pct = (wins / gamesPlayed) * 100
  const rounded = Math.round(pct * 10) / 10
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`
}

export async function fetchSoloProfileStats(userId: string): Promise<SoloProfileStats> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_SOLO }

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('solo_leaderboard')
    .select('games_played, best_score')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) return { ...EMPTY_SOLO }

  return {
    gamesPlayed: typeof data.games_played === 'number' ? data.games_played : 0,
    bestScore: typeof data.best_score === 'number' ? data.best_score : 0,
  }
}

export async function fetchMultiplayerProfileStats(
  userId: string,
): Promise<MultiplayerProfileStats> {
  if (!isSupabaseConfigured || !userId) return { ...EMPTY_MULTI }

  const supabase = getSupabase()
  const [gamesResult, winsResult] = await Promise.all([
    supabase
      .from('game_history_players')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('game_history_players')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('rank', 1),
  ])

  return {
    gamesPlayed: gamesResult.error ? 0 : (gamesResult.count ?? 0),
    wins: winsResult.error ? 0 : (winsResult.count ?? 0),
  }
}