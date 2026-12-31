// Public session check for the static landing page: returns whether the
// visitor is signed in and which dashboard path matches their role, with no
// private data and no-store caching.

import { NextResponse } from 'next/server'
import { isAdmin } from '@/lib/admin/access'
import { dashboardRedirect, type ProfileRole } from '@/lib/auth/redirects'
import { getCurrentProfile } from '@/lib/auth/session'

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
}

export async function GET() {
  try {
    const { user, profile } = await getCurrentProfile()

    if (!user || !profile) {
      return NextResponse.json(
        { loggedIn: false, dashboardPath: null },
        { headers: NO_STORE_HEADERS },
      )
    }

    const admin = await isAdmin()
    const role = (profile.role ?? null) as ProfileRole | null
    const dashboardPath = dashboardRedirect({
      hasUser: true,
      hasProfile: true,
      isAdmin: admin,
      role,
    })

    return NextResponse.json(
      {
        loggedIn: Boolean(dashboardPath),
        dashboardPath,
      },
      { headers: NO_STORE_HEADERS },
    )
  } catch {
    return NextResponse.json(
      { loggedIn: false, dashboardPath: null },
      { headers: NO_STORE_HEADERS },
    )
  }
}
