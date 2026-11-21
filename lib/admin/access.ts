// The guard of the admin area: only the users in the admins table may see it.

import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'

// True when the signed-in user is an admin. The check runs on the server: it
// asks the database, which looks the user up in the admins table.
export async function isAdmin(): Promise<boolean> {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('is_admin')

  if (error) {
    return false
  }

  return data === true
}

// The guard every admin page and every admin action calls. A visitor without
// a session is sent to the login page, everybody else who is not an admin is
// sent back to their own dashboard.
export async function requireAdmin() {
  const { user, profile } = await getCurrentProfile()

  if (!user) {
    redirect('/login')
  }

  if (!profile) {
    redirect('/login')
  }

  const admin = await isAdmin()

  if (!admin) {
    redirect('/dashboard')
  }

  return { user, profile }
}
