// Supabase session helper for the Next.js proxy (formerly middleware).
// Refreshes the auth session and copies auth cookies onto the response.

import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from '@/lib/supabase/env'

// The cookies @supabase/ssr writes for the session (including its chunked
// variants). Only the names are used; the values are never read or logged.
function isSupabaseAuthCookie(name: string) {
  return name.startsWith('sb-') && name.includes('-auth-token')
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  if (!isSupabaseConfigured()) {
    // Credentials are not filled in yet: let the request through untouched.
    return { supabase: null, user: null, response }
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options)
        })
      },
    },
  })

  // getUser() validates the JWT with the Supabase auth server.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // A session cookie that cannot be refreshed is treated as logged out, and
  // removed from the browser so the next request does not try to refresh it
  // again.
  if (!user) {
    request.cookies.getAll().forEach(({ name }) => {
      if (isSupabaseAuthCookie(name)) {
        response.cookies.delete(name)
      }
    })
  }

  return { supabase, user, response }
}
