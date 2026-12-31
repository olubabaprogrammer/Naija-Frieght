// A card of one open trip on the marketplace: who drives it, the route, the
// departure, how full it is, the load types it carries and the fit.

import Link from 'next/link'
import { FillMeter } from '@/app/components/fill-meter'
import type { FitResult } from '@/lib/marketplace/fit'
import { formatDateTime, formatNaira, formatNumber, formatRelativeTime } from '@/lib/format'
import type { BoardTrip } from '@/lib/queries/marketplace'
import { FitBadges } from './fit-badges'
import { PersonChip } from './person-chip'
import { RouteLine } from './route-line'

export function TruckCard({
  trip,
  loadTypes,
  fit,
  selectedLoadId,
}: {
  trip: BoardTrip
  loadTypes: Map<string, string>
  fit: FitResult | null
  selectedLoadId: string | null
}) {
  const bookedKg = Math.max(0, trip.truck_capacity_kg - trip.remaining_capacity_kg)
  const href = selectedLoadId
    ? `/marketplace/trucks/${trip.id}?for_load=${selectedLoadId}`
    : `/marketplace/trucks/${trip.id}`

  return (
    <li className="marketplace-card">
      <PersonChip
        person={trip.owner}
        fallbackName="Truck owner"
        tag={trip.is_mine ? 'Yours' : undefined}
      />

      <RouteLine
        origin={trip.origin}
        viaStates={trip.via_states}
        destination={trip.destination}
      />

      <p className="meta">
        <strong className="label-caps">Departs</strong> {formatRelativeTime(trip.departs_at)} ·{' '}
        {formatDateTime(trip.departs_at)}
      </p>

      <FillMeter bookedKg={bookedKg} capacityKg={trip.truck_capacity_kg} />

      <p className="meta">
        {formatNumber(trip.remaining_capacity_kg)} kg still free ·{' '}
        {trip.accepted_load_count}{' '}
        {trip.accepted_load_count === 1 ? 'load' : 'loads'} already booked
      </p>

      <p className="marketplace-card__chips">
        <span className="marketplace-chip">
          {labelForVehicle(trip.vehicle_type)}
        </span>

        {trip.truck_load_type_ids.map((typeId) => (
          <span className="marketplace-chip marketplace-chip--soft" key={typeId}>
            {loadTypes.get(typeId) ?? typeId.replace(/_/g, ' ')}
          </span>
        ))}
      </p>

      <p className="meta">
        {trip.full_truck_price !== null
          ? `Full truck ${formatNaira(trip.full_truck_price)}`
          : 'No full-truck price: agree a price with the driver.'}
      </p>

      {fit ? <FitBadges fit={fit} showReasons={false} /> : null}

      <div className="row-actions">
        <Link className="button button--small" href={href}>
          View truck
        </Link>
      </div>
    </li>
  )
}

function labelForVehicle(vehicleType: string | null): string {
  if (!vehicleType) return 'Truck'

  return vehicleType.replace(/_/g, ' ')
}
