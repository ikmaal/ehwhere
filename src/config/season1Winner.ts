import { isSeason1Ended } from '../data/seasons'
import { fetchSoloLeaderboardFirstPlaceUserId } from '../utils/soloLeaderboardApi'

/** Display name on the Season 1 winner inbox message and meal coupon. */
export const SEASON_1_WINNER_DISPLAY_NAME = 'Nimalan'

export function isSeason1WinnerUser(
  userId: string | undefined,
  winnerUserId: string | null,
): boolean {
  if (!userId || !winnerUserId) return false
  return userId === winnerUserId
}

export async function fetchSeason1WinnerUserId(): Promise<string | null> {
  if (!isSeason1Ended()) return null
  return fetchSoloLeaderboardFirstPlaceUserId()
}