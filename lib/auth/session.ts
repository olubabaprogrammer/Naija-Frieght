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

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, phone, role')
    .eq('id', user.id)
    .maybeSingle()

  return { user, profile }
}
