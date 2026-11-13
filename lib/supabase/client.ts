// Browser-side Supabase client factory for use in React client components.

import { createBrowserClient } from '@supabase/ssr'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey)
}
