import { getSupabase, isSupabaseConfigured } from '../lib/supabase'

export type SoloProfileStats = {
  gamesPlayed: number
  bestScore: number
  /** Highest points earned in any single solo round (max 5,000). */
  bestRoundScore: number
}

export type MultiplayerProfileStats = {
  gamesPlayed: number
  wins: number
}

const EMPTY_SOLO: SoloProfileStats = { gamesPlayed: 0, bestScore: 0, bestRoundScore: 0 }

function parseNonNegativeInt(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.floor(n)
}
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
    .select('games_played, best_score, best_round_score')
    .eq('user_id', userId)
    .maybeSingle()

  if (error || !data) return { ...EMPTY_SOLO }

  return {
    gamesPlayed: parseNonNegativeInt(data.games_played),
    bestScore: parseNonNegativeInt(data.best_score),
    bestRoundScore: parseNonNegativeInt(data.best_round_score),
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