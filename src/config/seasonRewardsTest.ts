import type { User } from '@supabase/supabase-js'
import { isFeedbackAdminUser } from './feedbackAdmin'

export const SEASON1_MEAL_COUPON_PREFIX = 'EHWHERE-S1-MEAL'

const envTestMode = import.meta.env.VITE_SEASON1_MEAL_COUPON_TEST
const envTestUserIds = (import.meta.env.VITE_SEASON1_MEAL_COUPON_USER_IDS ?? '')
  .split(',')
  .map((id: string) => id.trim())
  .filter(Boolean)

function isEnvSeason1CouponTestEnabled(): boolean {
  if (envTestMode === '1' || envTestMode === 'true') return true
  if (envTestMode === '0' || envTestMode === 'false') return false
  return import.meta.env.DEV
}

/** Temporary: Season 1 winner meal coupon for test accounts. */
export function userHasSeason1TestMealCoupon(user: User | null | undefined): boolean {
  if (!user || user.is_anonymous === true) return false

  if (envTestUserIds.includes(user.id)) return true
  if (isFeedbackAdminUser(user)) return true
  if (isEnvSeason1CouponTestEnabled()) return true

  return false
}