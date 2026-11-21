// /dashboard: redirects each signed-in user to the dashboard for their role,
// or to the admin area. A signed-in user without a profile row sees a clear
// message instead of being sent back to /login (which would loop).

import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/admin/access'
import { getCurrentProfile } from '@/lib/auth/session'
import { dashboardRedirect, type ProfileRole } from '@/lib/auth/redirects'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const { user, profile } = await getCurrentProfile()

  const target = dashboardRedirect({
    hasUser: Boolean(user),
    hasProfile: Boolean(profile),
    isAdmin: profile ? await isAdmin() : false,
    role: (profile?.role as ProfileRole | undefined) ?? null,
  })

  if (target) {
    redirect(target)
  }

  return (
    <main className="container">
      <div className="card">
        <h1>Your profile is missing</h1>
        <p className="subtitle">
          You are signed in, but this account has no profile yet. Sign out and
          sign in again, or contact support.
        </p>
      </div>
    </main>
  )
}
