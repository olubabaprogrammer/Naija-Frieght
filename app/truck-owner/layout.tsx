// The layout of the truck owner area: the shared dashboard shell with the owner sections.

import { DashboardShell } from '@/app/components/dashboard-shell'
import { requireProfile } from '@/lib/dashboard'
import { displayName } from '@/lib/profile/display-name'

export const dynamic = 'force-dynamic'

const SECTIONS = [
  { label: 'Overview', href: '/truck-owner' },
  { label: 'My trucks', href: '/truck-owner/trucks' },
  { label: 'Trips', href: '/truck-owner/trips' },
  { label: 'Requests', href: '/truck-owner/requests' },
  { label: 'Shipments', href: '/truck-owner/shipments' },
  { label: 'Marketplace', href: '/marketplace' },
]

export default async function TruckOwnerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, profile } = await requireProfile('truck_owner')
  const name = displayName(profile.full_name, user.email, profile.role)

  return (
    <DashboardShell
      name={name}
      title="Truck owner dashboard"
      subtitle="Manage your fleet, post trips and keep the shipments moving."
      sections={SECTIONS}
    >
      {children}
    </DashboardShell>
  )
}
