// The layout of the truck owner area: the shared dashboard shell with the owner sections.

import { DashboardShell } from '@/app/components/dashboard-shell'
import { requireProfile } from '@/lib/dashboard'

export const dynamic = 'force-dynamic'

const SECTIONS = [
  { label: 'Overview', href: '/truck-owner' },
  { label: 'My trucks', href: '/truck-owner/trucks' },
  { label: 'Trips', href: '/truck-owner/trips' },
  { label: 'Requests', href: '/truck-owner/requests' },
  { label: 'Shipments', href: '/truck-owner/shipments' },
]

export default async function TruckOwnerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireProfile('truck_owner')

  return (
    <DashboardShell
      title="Truck owner dashboard"
      subtitle="Manage your fleet, post trips and keep the shipments moving."
      sections={SECTIONS}
    >
      {children}
    </DashboardShell>
  )
}
