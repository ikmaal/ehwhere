import { getSupabase, isSupabaseConfigured } from '../lib/supabase'

export type SoloLeaderboardRow = {
  userId: string
  displayName: string
  avatarUrl: string | null
  bestScore: number
  updatedAt: string
}

const LEADERBOARD_LIMIT = 50

export async function fetchSoloLeaderboard(): Promise<SoloLeaderboardRow[]> {
  if (!isSupabaseConfigured) return []

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('solo_leaderboard')
    .select('user_id, display_name, avatar_url, best_score, updated_at')
    .order('best_score', { ascending: false })
    .limit(LEADERBOARD_LIMIT)

  if (error || !data) return []

  return data.map((row) => ({
    userId: row.user_id as string,
    displayName: row.display_name as string,
    avatarUrl: (row.avatar_url as string | null) ?? null,
    bestScore: row.best_score as number,
    updatedAt: row.updated_at as string,
  }))
}

export async function submitSoloLeaderboardScore(
  displayName: string,
  score: number,
  avatarUrl?: string | null,
  bestRoundInGame?: number,
  fiveKRoundsInGame?: number,
): Promise<{ bestScore: number | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { bestScore: null, error: 'Leaderboard is not available.' }
  }

  const supabase = getSupabase()
  const roundBest =
    typeof bestRoundInGame === 'number' && Number.isFinite(bestRoundInGame)
      ? Math.round(Math.max(0, bestRoundInGame))
      : null
  const fiveKInGame =
    typeof fiveKRoundsInGame === 'number' && Number.isFinite(fiveKRoundsInGame)
      ? Math.max(0, Math.floor(fiveKRoundsInGame))
      : 0

  const { data, error } = await supabase.rpc('submit_solo_leaderboard_score', {
    p_display_name: displayName,
    p_score: Math.round(score),
    p_avatar_url: avatarUrl?.trim() || null,
    p_round_best: roundBest,
    p_five_k_in_game: fiveKInGame,
  })

  if (error) {
    return { bestScore: null, error: error.message }
  }

  return { bestScore: typeof data === 'number' ? data : null, error: null }
}

/** Solo leaderboard #1 when the row has a positive best score. */
export async function fetchSoloLeaderboardFirstPlaceUserId(): Promise<string | null> {
  if (!isSupabaseConfigured) return null

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('solo_leaderboard')
    .select('user_id, best_score')
    .order('best_score', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error || !data) return null

  const bestScore = typeof data.best_score === 'number' ? data.best_score : Number(data.best_score)
  if (!Number.isFinite(bestScore) || bestScore <= 0) return null

  return typeof data.user_id === 'string' ? data.user_id : null
}