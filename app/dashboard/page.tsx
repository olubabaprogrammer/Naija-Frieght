// /dashboard: redirects each signed-in user to the dashboard for their role.

import { redirect } from 'next/navigation'
import { requireProfile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const { profile } = await requireProfile()

  redirect(profile.role === 'truck_owner' ? '/truck-owner' : '/farmer')
}
