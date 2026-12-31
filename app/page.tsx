// The public landing page: everybody may see it, and the buttons follow the session.

import type { Metadata } from 'next'
import { LandingPage } from '@/app/components/landing-v2/landing-page'
import { isAdmin } from '@/lib/admin/access'
import { dashboardRedirect, type ProfileRole } from '@/lib/auth/redirects'
import { getCurrentProfile } from '@/lib/auth/session'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Naija Freight - the truck for your load, found for you',
  description:
    'Naija Freight matches the load of a farmer to a truck that can carry it, holds the payment until the load is delivered and tracks the shipment from the pick-up to the drop-off.',
}

export default async function Home() {
  const { user, profile } = await getCurrentProfile()

  // A signed-in visitor is not sent away: the landing page stays reachable,
  // and its buttons point at the dashboard that belongs to their role.
  const target = user
    ? dashboardRedirect({
        hasUser: true,
        hasProfile: Boolean(profile),
        isAdmin: profile ? await isAdmin() : false,
        role: (profile?.role as ProfileRole | undefined) ?? null,
      })
    : null

  const dashboardHref =
    user && target && target !== '/login' ? target : user ? '/dashboard' : null

  return <LandingPage dashboardHref={dashboardHref} />
}
