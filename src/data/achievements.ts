import type { SoloProfileStats } from '../utils/profileStatsApi'
import { MAX_POINTS_PER_ROUND } from '../utils/geo'

export type AchievementDefinition = {
  id: string
  title: string
  description: string
  imageUrl: string
}

const badgeBase = import.meta.env.BASE_URL

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'score-5k',
    title: '5K Club',
    description: `Score ${MAX_POINTS_PER_ROUND.toLocaleString()} points in a single solo round (perfect guess)`,
    imageUrl: `${badgeBase}ehwhere_5k.png`,
  },
]

export function getUnlockedAchievementIds(solo: SoloProfileStats): Set<string> {
  const unlocked = new Set<string>()
  const bestRound = Number(solo.bestRoundScore)
  if (Number.isFinite(bestRound) && bestRound === MAX_POINTS_PER_ROUND) {
    unlocked.add('score-5k')
  }
  return unlocked
}