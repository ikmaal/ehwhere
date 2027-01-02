import type { User } from '@supabase/supabase-js'
import {
  SEASON1_MEAL_COUPON_PREFIX,
  userHasSeason1TestMealCoupon,
} from '../config/seasonRewardsTest'
import { getDisplayName } from './auth'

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
    recipientName: getDisplayName(user),
    couponCode: `${SEASON1_MEAL_COUPON_PREFIX}-${suffix}`,
    listTitle: 'Free Meal Coupon',
    listHint: 'Season 1 winner reward',
    routePath: '/profile/inbox/rewards/season1-meal',
  }
}

export function getSeason1MealCouponRewardForUser(user: User): InboxMealCouponReward | null {
  if (!userHasSeason1TestMealCoupon(user)) return null
  return buildSeason1MealCouponReward(user)
}

export function getInboxRewardsForUser(user: User): InboxMealCouponReward[] {
  const reward = getSeason1MealCouponRewardForUser(user)
  return reward ? [reward] : []
}