import { getSupabase, isSupabaseConfigured } from '../lib/supabase'

/** Profile row fields exposed to other authenticated players. */
export async function fetchProfileAccountCreatedAt(userId: string): Promise<string | null> {
  if (!isSupabaseConfigured || !userId) return null

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .select('created_at')
    .eq('id', userId)
    .maybeSingle()

  if (error || !data) return null
  return typeof data.created_at === 'string' ? data.created_at : null
}