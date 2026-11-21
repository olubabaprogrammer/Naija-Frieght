// Service-role Supabase client for server-side payment writes; it never reaches the browser.

import 'server-only'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseUrl } from '@/lib/supabase/env'

let adminClient: SupabaseClient | null = null

// A client that bypasses RLS. Only the server may use it, and only for the
// writes the database policies deliberately keep away from the browser.
export function getAdminClient(): SupabaseClient {
  if (adminClient) return adminClient

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!serviceRoleKey) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is not set. Add it to .env.local to enable payments.',
    )
  }

  adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  return adminClient
}
