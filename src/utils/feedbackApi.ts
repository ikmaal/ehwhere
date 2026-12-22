import type { User } from '@supabase/supabase-js'
import { getSupabase, isSupabaseConfigured } from '../lib/supabase'
import { isFeedbackAdminEmail } from '../config/feedbackAdmin'
import { getDisplayName } from './auth'

export const FEEDBACK_BUCKET = 'feedback'
export const MAX_FEEDBACK_IMAGES = 4
export const MAX_FEEDBACK_IMAGE_MB = 5
export const MAX_FEEDBACK_IMAGE_BYTES = MAX_FEEDBACK_IMAGE_MB * 1024 * 1024
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])

export type FeedbackRow = {
  id: string
  user_id: string
  is_anonymous: boolean
  message: string
  reporter_name: string | null
  reporter_email: string | null
  image_paths: string[]
  created_at: string
}

function extensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png'
  if (mime === 'image/webp') return 'webp'
  if (mime === 'image/gif') return 'gif'
  return 'jpg'
}

function validateImages(files: File[]): string | null {
  if (files.length > MAX_FEEDBACK_IMAGES) {
    return `You can attach up to ${MAX_FEEDBACK_IMAGES} images.`
  }
  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return 'Use JPG, PNG, WebP, or GIF images only.'
    }
    if (file.size > MAX_FEEDBACK_IMAGE_BYTES) {
      return `Each image must be ${MAX_FEEDBACK_IMAGE_MB} MB or smaller.`
    }
  }
  return null
}

export async function submitAppFeedback(
  user: User,
  options: {
    message: string
    isAnonymous: boolean
    imageFiles: File[]
  },
): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured) {
    return { error: 'Feedback is not available right now.' }
  }

  const trimmed = options.message.trim()
  if (trimmed.length < 1) {
    return { error: 'Please write your feedback before submitting.' }
  }
  if (trimmed.length > 4000) {
    return { error: 'Feedback must be 4,000 characters or fewer.' }
  }

  const imageError = validateImages(options.imageFiles)
  if (imageError) return { error: imageError }

  const supabase = getSupabase()
  const feedbackId = crypto.randomUUID()
  const imagePaths: string[] = []

  for (let index = 0; index < options.imageFiles.length; index += 1) {
    const file = options.imageFiles[index]!
    const ext = extensionForMime(file.type)
    const path = `${user.id}/${feedbackId}/${index}.${ext}`
    const { error: uploadError } = await supabase.storage
      .from(FEEDBACK_BUCKET)
      .upload(path, file, { upsert: false, contentType: file.type })

    if (uploadError) {
      if (uploadError.message.toLowerCase().includes('bucket')) {
        return {
          error:
            'Feedback storage is not set up. Run supabase/app-feedback.sql in the Supabase SQL Editor.',
        }
      }
      return { error: uploadError.message }
    }
    imagePaths.push(path)
  }

  const row = {
    id: feedbackId,
    user_id: user.id,
    is_anonymous: options.isAnonymous,
    message: trimmed,
    reporter_name: options.isAnonymous ? null : getDisplayName(user),
    reporter_email: options.isAnonymous ? null : user.email ?? null,
    image_paths: imagePaths,
  }

  const { error: insertError } = await supabase.from('app_feedback').insert(row)

  if (insertError) {
    const denied =
      insertError.code === '42501' ||
      insertError.message.toLowerCase().includes('permission denied')
    if (denied) {
      return {
        error:
          'Could not save feedback (database permission). Run supabase/fix-app-feedback-permissions.sql in the Supabase SQL Editor, then try again.',
      }
    }
    return { error: insertError.message }
  }

  return { error: null }
}

export async function fetchAppFeedbackInbox(): Promise<{
  rows: FeedbackRow[]
  error: string | null
}> {
  if (!isSupabaseConfigured) {
    return { rows: [], error: 'Feedback is not configured.' }
  }

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('app_feedback')
    .select(
      'id, user_id, is_anonymous, message, reporter_name, reporter_email, image_paths, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) {
    return { rows: [], error: error.message }
  }

  return { rows: (data ?? []) as FeedbackRow[], error: null }
}

export async function signedFeedbackImageUrl(
  path: string,
  expiresSec = 3600,
): Promise<string | null> {
  if (!isSupabaseConfigured || !path) return null
  const supabase = getSupabase()
  const { data, error } = await supabase.storage
    .from(FEEDBACK_BUCKET)
    .createSignedUrl(path, expiresSec)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

export function canViewFeedbackInbox(user: User | null | undefined): boolean {
  return isFeedbackAdminEmail(user?.email)
}