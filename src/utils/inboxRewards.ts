import type { User } from '@supabase/supabase-js'
import {
  isSeason1WinnerUser,
  SEASON_1_WINNER_DISPLAY_NAME,
} from '../config/season1Winner'

export const SEASON1_MEAL_COUPON_PREFIX = 'EHWHERE-S1-MEAL'

export type InboxMealCouponReward = {
  kind: 'season1-meal'
  recipientName: string
  couponCode: string
  listTitle: string
  listHint: string
  routePath: '/profile/inbox/rewards/season1-meal'
}

function buildSeason1MealCouponReward(user: User): InboxMealCouponReward {
  const suffix = user.id.replace(/-/g, '').slice(0, 8).toUpperCase()
  return {
    kind: 'season1-meal',
    recipientName: SEASON_1_WINNER_DISPLAY_NAME,
    couponCode: `${SEASON1_MEAL_COUPON_PREFIX}-${suffix}`,
    listTitle: 'Free Meal Coupon',
    listHint: 'Season 1 winner reward',
    routePath: '/profile/inbox/rewards/season1-meal',
  }
}

export function getSeason1MealCouponRewardForUser(
  user: User,
  winnerUserId: string | null,
): InboxMealCouponReward | null {
  if (!isSeason1WinnerUser(user.id, winnerUserId)) return null
  return buildSeason1MealCouponReward(user)
}

export function getInboxRewardsForUser(
  user: User,
  winnerUserId: string | null,
): InboxMealCouponReward[] {
  const reward = getSeason1MealCouponRewardForUser(user, winnerUserId)
  return reward ? [reward] : []
}