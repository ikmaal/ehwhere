import type { SoloProfileStats } from '../utils/profileStatsApi'

export type AchievementDefinition = {
  id: string
  title: string
  description: string
  imageUrl: string
}

/** Set false before release — shows the 5K badge unlocked for UI testing. */
export const ACHIEVEMENT_TEST_UNLOCK_5K = true

const badgeBase = import.meta.env.BASE_URL

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'score-5k',
    title: '5K Club',
    description: 'Score 5,000+ points in one solo game',
    imageUrl: `${badgeBase}ehwhere_5k.png`,
  },
]

export function getUnlockedAchievementIds(solo: SoloProfileStats): Set<string> {
  const unlocked = new Set<string>()
  if (solo.bestScore >= 5000) {
    unlocked.add('score-5k')
  }
  if (ACHIEVEMENT_TEST_UNLOCK_5K) {
    unlocked.add('score-5k')
  }
  return unlocked
}