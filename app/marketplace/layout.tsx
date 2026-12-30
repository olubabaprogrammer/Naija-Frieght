// The layout of the marketplace: the shared dashboard shell with the two
// boards as its sections.

import { DashboardShell } from '@/app/components/dashboard-shell'
import { requireProfile } from '@/lib/dashboard'
import { displayName } from '@/lib/profile/display-name'

export const dynamic = 'force-dynamic'

const SECTIONS = [
  { label: 'Available trucks', href: '/marketplace/trucks' },
  { label: 'Loads waiting', href: '/marketplace/loads' },
]

export default async function MarketplaceLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireProfile()
  const name = displayName(profile.full_name, user.email, profile.role)

  return (
    <DashboardShell
      name={name}
      title="Marketplace"
      subtitle="Browse the open trucks and the loads waiting, then book a trip together."
      sections={SECTIONS}
    >
      <div className="label-caps-scope">{children}</div>
    </DashboardShell>
  )
}
