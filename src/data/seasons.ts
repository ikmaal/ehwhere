/** First moment of Season 1 (solo leaderboard, Singapore time). */
export const SEASON_1_START_ISO = '2026-12-01T00:00:00+08:00'

/** First moment after Season 1 (solo leaderboard, December 2026, Singapore time). */
export const SEASON_1_END_ISO = '2027-01-01T00:00:00+08:00'

const SEASON_1_END_MS = Date.parse(SEASON_1_END_ISO)

export function isSeason1Ended(nowMs: number = Date.now()): boolean {
  return Number.isFinite(SEASON_1_END_MS) && nowMs >= SEASON_1_END_MS
}

export const SEASON_1_START_LABEL = '1 December 2026'
export const SEASON_1_END_LABEL = '31 December 2026'
export const SEASON_1_PERIOD_LABEL = '1 December – 31 December 2026'