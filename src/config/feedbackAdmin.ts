import type { User } from '@supabase/supabase-js'
import { getAuthUserEmails } from '../utils/auth'

/** Only this account can view submitted feedback in the app. */
export const FEEDBACK_ADMIN_EMAIL = 'ikmal528@gmail.com'

export function isFeedbackAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return email.trim().toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase()
}

export function isFeedbackAdminUser(user: User | null | undefined): boolean {
  if (!user) return false
  return getAuthUserEmails(user).some((email) => isFeedbackAdminEmail(email))
}