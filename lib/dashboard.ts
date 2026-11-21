// Shared helper for role-based dashboard pages: resolves the signed-in
// user's profile and redirects to the right dashboard (or to /login).

import { redirect } from 'next/navigation'
import { getCurrentProfile } from '@/lib/auth/session'

export type Profile = {
  id: string
  full_name: string | null
  phone: string | null
  role: 'farmer' | 'truck_owner'
  avatar_path?: string | null
  bio?: string | null
  business_name?: string | null
  home_state?: string | null
}

export async function requireProfile(expectedRole?: 'farmer' | 'truck_owner') {
  const { user, profile } = await getCurrentProfile()

  if (!user) {
    redirect('/login')
  }

  if (!profile) {
    redirect('/login')
  }

  const role = profile.role as 'farmer' | 'truck_owner'

  if (expectedRole && role !== expectedRole) {
    redirect(role === 'truck_owner' ? '/truck-owner' : '/farmer')
  }

  return { user, profile: { ...profile, role } as Profile }
}
