import { getSupabase } from '../lib/supabase'
import { isAllowedExternalAvatarUrl } from './avatarUrl'

const AVATAR_BUCKET = 'avatars'
export const MAX_AVATAR_MB = 10
export const MAX_AVATAR_BYTES = MAX_AVATAR_MB * 1024 * 1024
const ALLOWED_AVATAR_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function extensionForMime(mime: string): string {
  if (mime === 'image/png') return 'png'
  if (mime === 'image/webp') return 'webp'
  return 'jpg'
}

export async function saveUserProfile(
  userId: string,
  displayName: string,
  avatarFile?: File | null,
  avatarUrlFromPicker?: string | null,
): Promise<{ error: string | null }> {
  const trimmedName = displayName.trim()
  if (trimmedName.length < 2) {
    return { error: 'Display name must be at least 2 characters.' }
  }

  const supabase = getSupabase()
  let avatarUrl: string | undefined

  if (typeof avatarUrlFromPicker === 'string' && avatarUrlFromPicker.trim()) {
    const picked = avatarUrlFromPicker.trim()
    if (!isAllowedExternalAvatarUrl(picked)) {
      return { error: 'That GIF link is not allowed. Pick one from the list.' }
    }
    avatarUrl = picked.includes('?')
      ? `${picked}&v=${Date.now()}`
      : `${picked}?v=${Date.now()}`
  } else if (avatarFile) {
    if (!ALLOWED_AVATAR_TYPES.has(avatarFile.type)) {
      return { error: 'Use a JPG, PNG, or WebP image.' }
    }
    if (avatarFile.size > MAX_AVATAR_BYTES) {
      return { error: `Image must be ${MAX_AVATAR_MB} MB or smaller.` }
    }

    const ext = extensionForMime(avatarFile.type)
    const path = `${userId}/avatar.${ext}`
    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(path, avatarFile, { upsert: true, contentType: avatarFile.type })

    if (uploadError) {
      if (uploadError.message.toLowerCase().includes('bucket')) {
        return {
          error:
            'Avatar storage is not set up. Run supabase/storage.sql in your Supabase SQL Editor.',
        }
      }
      return { error: uploadError.message }
    }

    const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path)
    avatarUrl = `${data.publicUrl}?v=${Date.now()}`
  }

  const metadata: { display_name: string; avatar_url?: string } = {
    display_name: trimmedName,
  }
  if (avatarUrl) {
    metadata.avatar_url = avatarUrl
  }

  const { error: authError } = await supabase.auth.updateUser({ data: metadata })
  if (authError) {
    return { error: authError.message }
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: userId,
      display_name: trimmedName,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    if (profileError.message.toLowerCase().includes('permission denied')) {
      return {
        error:
          'Profile table permissions are missing. Run supabase/schema.sql (or supabase/fix-profiles-permissions.sql) in the Supabase SQL Editor.',
      }
    }
    return { error: profileError.message }
  }

  return { error: null }
}