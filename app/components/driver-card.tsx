// The card that tells a farmer who is driving the truck and how to call the
// driver. Shared by the real match list, the shipment page and the demo.

import type { TripDriver } from '@/lib/matching/engine'
import { ProfileCard } from './profile-card'

export function DriverCard({
  driver,
  title = 'Your driver',
}: {
  driver: TripDriver
  title?: string
}) {
  return (
    <ProfileCard person={driver} title={title} fallbackName="Truck driver" />
  )
}
