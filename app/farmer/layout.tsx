// The layout of the farmer area: the shared dashboard shell with the farmer sections.

import { DashboardShell } from '@/app/components/dashboard-shell'
import { requireProfile } from '@/lib/dashboard'
import { displayName } from '@/lib/profile/display-name'

export const dynamic = 'force-dynamic'

const SECTIONS = [
  { label: 'Overview', href: '/farmer' },
  { label: 'My loads', href: '/farmer/loads' },
  { label: 'Requests', href: '/farmer/requests' },
  { label: 'Shipments', href: '/farmer/shipments' },
  { label: 'Marketplace', href: '/marketplace' },
]

export default async function FarmerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireProfile('farmer')
  const name = displayName(profile.full_name, user.email, profile.role)

  return (
    <DashboardShell
      name={name}
      title="Farmer dashboard"
      subtitle="Post loads, follow the requests and track the shipments."
      sections={SECTIONS}
    >
      {children}
    </DashboardShell>
  )
}
