import type { User } from '@supabase/supabase-js'
import {
  hasPlayedFirstGame,
  totalGamesPlayed,
  type MultiplayerProfileStats,
  type SoloProfileStats,
} from '../utils/profileStatsApi'
import { MAX_POINTS_PER_ROUND, PERFECT_ROUND_RADIUS_M } from '../utils/geo'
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
    id: 'ten-games',
    title: '10 Games',
    description: 'Play 10 solo or multiplayer games',
    imageUrl: `${badgeBase}ehwhere_tengame.png`,
  },
  {
    id: 'fifty-games',
    title: '50 Games',
    description: 'Play 50 solo or multiplayer games',
    imageUrl: `${badgeBase}ehwhere_fiftygame.png`,
  },
  {
    id: 'multi-one-win',
    title: 'First Win',
    description: 'Win a multiplayer game',
    imageUrl: `${badgeBase}ehwhere_onewin.png`,
  },
  {
    id: 'multi-ten-wins',
    title: '10 Wins',
    description: 'Win 10 multiplayer games',
    imageUrl: `${badgeBase}ehwhere_tenwin.png`,
  },
  {
    id: 'multi-fifty-wins',
    title: '50 Wins',
    description: 'Win 50 multiplayer games',
    imageUrl: `${badgeBase}ehwhere_fiftywin.png`,
  },
  {
    id: 'score-5k',
    title: '5K Club',
    description: `Score ${MAX_POINTS_PER_ROUND.toLocaleString()} points in one round (within ${PERFECT_ROUND_RADIUS_M} m) in solo, multiplayer, or ranked`,
    imageUrl: `${badgeBase}ehwhere_5k.png`,
  },
  {
    id: 'season-1-champion',
    title: 'Season 1 Top Player',
    description: '#1 on the solo leaderboard for Season 1',
    imageUrl: `${badgeBase}ehwhere_season1.png`,
  },
]

export type AchievementUnlockContext = {
  /** True when the viewing user finished Season 1 at #1 on the solo leaderboard. */
  season1Champion?: boolean
  /** Account sign-up time when viewing another player (no full auth user). */
  accountCreatedAt?: string | null
}

export type AchievementStats = {
  solo: SoloProfileStats
  multi: MultiplayerProfileStats
  rankedFiveKRounds: number
}

export function hasFiveKClubAchievement(stats: AchievementStats): boolean {
  if (stats.solo.fiveKRounds >= 1) return true
  if (stats.multi.fiveKRounds >= 1) return true
  if (stats.rankedFiveKRounds >= 1) return true
  const bestRound = Number(stats.solo.bestRoundScore)
  return Number.isFinite(bestRound) && bestRound === MAX_POINTS_PER_ROUND
}

/** Unlocked from account metadata only — no profile stats fetch required. */
export const INSTANT_ACHIEVEMENT_IDS = new Set<string>(['day-1'])

function accountCreatedMs(
  user: User | null,
  context: AchievementUnlockContext,
): number | null {
  const raw = user?.created_at ?? context.accountCreatedAt
  if (!raw) return null
  const createdMs = Date.parse(raw)
  return Number.isFinite(createdMs) ? createdMs : null
}

function qualifiesForDay1Achievement(
  user: User | null,
  context: AchievementUnlockContext,
): boolean {
  if (!Number.isFinite(DAY1_ACHIEVEMENT_CUTOFF_MS)) return false
  const createdMs = accountCreatedMs(user, context)
  if (createdMs == null) return false
  return createdMs < DAY1_ACHIEVEMENT_CUTOFF_MS
}

export function getUnlockedAchievementIds(
  stats: AchievementStats,
  user: User | null,
  context: AchievementUnlockContext = {},
): Set<string> {
  const unlocked = new Set<string>()
  if (qualifiesForDay1Achievement(user, context)) {
    unlocked.add('day-1')
  }
  if (hasFiveKClubAchievement(stats)) {
    unlocked.add('score-5k')
  }
  if (hasPlayedFirstGame(stats)) {
    unlocked.add('first-game')
  }
  const gamesPlayed = totalGamesPlayed(stats)
  if (gamesPlayed >= 10) unlocked.add('ten-games')
  if (gamesPlayed >= 50) unlocked.add('fifty-games')
  const wins = Number(stats.multi.wins)
  if (Number.isFinite(wins)) {
    if (wins >= 1) unlocked.add('multi-one-win')
    if (wins >= 10) unlocked.add('multi-ten-wins')
    if (wins >= 50) unlocked.add('multi-fifty-wins')
  }
  if (context.season1Champion) {
    unlocked.add('season-1-champion')
  }
  return unlocked
}