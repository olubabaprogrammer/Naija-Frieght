// Server-only helper that reads the current authenticated user and their
// profile row from Supabase.

import { cookies } from 'next/headers'
import { isSupabaseConfigured } from '@/lib/supabase/env'
import { createClient } from '@/lib/supabase/server'

export async function getCurrentProfile() {
  // Always read the cookies first so the route stays dynamic and is never
  // prerendered with a stale auth state.
  await cookies()

  if (!isSupabaseConfigured()) {
    return { user: null, profile: null }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) return { user: null, profile: null }

  // Select the columns the table actually has instead of a fixed list: the
  // profile columns (avatar_path, bio) are added by a later migration.
  // A missing optional column used to make this query fail, which made the
  // page think the user had no profile while the proxy (which only asks for
  // the id) still saw one, and the two redirects looped forever.
  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle()

  return { user, profile }
}
