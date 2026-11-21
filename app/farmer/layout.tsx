// The layout of the farmer area: the shared dashboard shell with the farmer sections.

import { DashboardShell } from '@/app/components/dashboard-shell'
import { requireProfile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

const SECTIONS = [
  { label: 'Overview', href: '/farmer' },
  { label: 'My loads', href: '/farmer/loads' },
  { label: 'Requests', href: '/farmer/requests' },
  { label: 'Shipments', href: '/farmer/shipments' },
]

export default async function FarmerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireProfile('farmer')

  return (
    <DashboardShell
      title="Farmer dashboard"
      subtitle="Post loads, follow the requests and track the shipments."
      sections={SECTIONS}
    >
      {children}
    </DashboardShell>
  )
}
