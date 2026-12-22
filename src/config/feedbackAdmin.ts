/** Only this account can view submitted feedback in the app. */
export const FEEDBACK_ADMIN_EMAIL = 'ikmal528@gmail.com'

export function isFeedbackAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false
  return email.trim().toLowerCase() === FEEDBACK_ADMIN_EMAIL.toLowerCase()
}