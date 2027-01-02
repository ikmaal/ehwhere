import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { getDailyChallengeDateKey } from './dailyChallenge'

export type DailyChallengeStatus = {
  challengeDate: string
  played: boolean
  yourScore: number | null
}

export type DailyChallengeLeaderboardRow = {
  userId: string
  displayName: string
  avatarUrl: string | null
  totalScore: number
  completedAt: string
}

export async function fetchDailyChallengeStatus(
  dateKey = getDailyChallengeDateKey(),
): Promise<DailyChallengeStatus> {
  if (!isSupabaseConfigured) {
    return { challengeDate: dateKey, played: false, yourScore: null }
  }

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_daily_challenge_status', {
    p_challenge_date: dateKey,
  })

  if (error || !data || typeof data !== 'object') {
    return { challengeDate: dateKey, played: false, yourScore: null }
  }

  const row = data as Record<string, unknown>
  const yourScore =
    typeof row.your_score === 'number' && Number.isFinite(row.your_score)
      ? row.your_score
      : null

  return {
    challengeDate:
      typeof row.challenge_date === 'string' ? row.challenge_date : dateKey,
    played: row.played === true,
    yourScore,
  }
}

export async function fetchDailyChallengeLeaderboard(
  dateKey = getDailyChallengeDateKey(),
  limit = 20,
): Promise<DailyChallengeLeaderboardRow[]> {
  if (!isSupabaseConfigured) return []

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('get_daily_challenge_leaderboard', {
    p_challenge_date: dateKey,
    p_limit: limit,
  })

  if (error || !Array.isArray(data)) return []

  return data
    .map((row) => {
      if (!row || typeof row !== 'object') return null
      const entry = row as Record<string, unknown>
      const userId = entry.user_id
      if (typeof userId !== 'string') return null
      return {
        userId,
        displayName:
          typeof entry.display_name === 'string' ? entry.display_name : 'Player',
        avatarUrl:
          typeof entry.avatar_url === 'string'
            ? entry.avatar_url
            : entry.avatar_url === null
              ? null
              : null,
        totalScore:
          typeof entry.total_score === 'number' ? entry.total_score : 0,
        completedAt:
          typeof entry.completed_at === 'string' ? entry.completed_at : '',
      }
    })
    .filter((row): row is DailyChallengeLeaderboardRow => row != null)
}

export async function submitDailyChallengeScore(
  displayName: string,
  score: number,
  avatarUrl?: string | null,
  dateKey = getDailyChallengeDateKey(),
): Promise<{ score: number | null; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { score: null, error: 'Daily Challenge requires Supabase.' }
  }

  const supabase = getSupabase()
  const { data, error } = await supabase.rpc('submit_daily_challenge_score', {
    p_challenge_date: dateKey,
    p_display_name: displayName,
    p_score: Math.round(Math.max(0, score)),
    p_avatar_url: avatarUrl?.trim() || null,
  })

  if (error) {
    return { score: null, error: error.message }
  }

  return { score: typeof data === 'number' ? data : Math.round(score), error: null }
}