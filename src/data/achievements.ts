import type { User } from '@supabase/supabase-js'
import type { MultiplayerProfileStats, SoloProfileStats } from '../utils/profileStatsApi'
import { MAX_POINTS_PER_ROUND } from '../utils/geo'

/**
 * Registered or guest accounts created before this moment (UTC) earn Day 1.
 * Sign-ups on or after this instant do not.
 */
export const DAY1_ACHIEVEMENT_CUTOFF_ISO = '2026-12-15T00:00:00+08:00'
const DAY1_ACHIEVEMENT_CUTOFF_MS = Date.parse(DAY1_ACHIEVEMENT_CUTOFF_ISO)

export type AchievementDefinition = {
  id: string
  title: string
  description: string
  imageUrl: string
}

const badgeBase = import.meta.env.BASE_URL

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'day-1',
    title: 'Day 1',
    description: 'Here since the beginning — playing Eh Where? on launch day',
    imageUrl: `${badgeBase}ehwhere_day1.png`,
  },
  {
    id: 'first-game',
    title: 'First Game',
    description: 'Play your first solo or multiplayer game',
    imageUrl: `${badgeBase}ehwhere_onegame.png`,
  },
  {
    id: 'multi-one-win',
    title: 'First Win',
    description: 'Win a multiplayer game',
    imageUrl: `${badgeBase}ehwhere_onewin.png`,
  },
  {
    id: 'score-5k',
    title: '5K Club',
    description: `Score ${MAX_POINTS_PER_ROUND.toLocaleString()} points in a single solo round (perfect guess)`,
    imageUrl: `${badgeBase}ehwhere_5k.png`,
  },
]

export type AchievementStats = {
  solo: SoloProfileStats
  multi: MultiplayerProfileStats
}

/** Unlocked from account metadata only — no profile stats fetch required. */
export const INSTANT_ACHIEVEMENT_IDS = new Set<string>(['day-1'])

function qualifiesForDay1Achievement(user: User | null): boolean {
  if (!user?.created_at || !Number.isFinite(DAY1_ACHIEVEMENT_CUTOFF_MS)) return false
  const createdMs = Date.parse(user.created_at)
  if (!Number.isFinite(createdMs)) return false
  return createdMs < DAY1_ACHIEVEMENT_CUTOFF_MS
}

export function getUnlockedAchievementIds(
  stats: AchievementStats,
  user: User | null,
): Set<string> {
  const unlocked = new Set<string>()
  if (qualifiesForDay1Achievement(user)) {
    unlocked.add('day-1')
  }
  const bestRound = Number(stats.solo.bestRoundScore)
  if (Number.isFinite(bestRound) && bestRound === MAX_POINTS_PER_ROUND) {
    unlocked.add('score-5k')
  }
  const soloGames = Number(stats.solo.gamesPlayed)
  const multiGames = Number(stats.multi.gamesPlayed)
  if (
    (Number.isFinite(soloGames) && soloGames >= 1) ||
    (Number.isFinite(multiGames) && multiGames >= 1)
  ) {
    unlocked.add('first-game')
  }
  const wins = Number(stats.multi.wins)
  if (Number.isFinite(wins) && wins >= 1) {
    unlocked.add('multi-one-win')
  }
  return unlocked
}