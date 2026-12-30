// A card of one open load waiting for a truck: who posted it, the type, the
// weight, the route, the deadline and the fit for the selected trip.

import Link from 'next/link'
import type { FitResult } from '@/lib/marketplace/fit'
import {
  formatDateTime,
  formatNumber,
  formatRelativeTime,
} from '@/lib/format'
import type { BoardLoad } from '@/lib/queries/marketplace'
import { FitBadges } from './fit-badges'
import { PersonChip } from './person-chip'
import { RouteLine } from './route-line'

export function LoadCard({
  load,
  loadTypes,
  fit,
  selectedTripId,
}: {
  load: BoardLoad
  loadTypes: Map<string, string>
  fit: FitResult | null
  selectedTripId: string | null
}) {
  const href = selectedTripId
    ? `/marketplace/loads/${load.id}?for_trip=${selectedTripId}`
    : `/marketplace/loads/${load.id}`

  return (
    <li className="marketplace-card">
      <PersonChip
        person={load.farmer}
        fallbackName="Farmer"
        tag={load.is_mine ? 'Yours' : undefined}
      />

      <RouteLine
        origin={load.origin}
        viaStates={null}
        destination={load.destination}
      />

      <p className="marketplace-card__chips">
        <span className="marketplace-chip">
          {loadTypes.get(load.load_type_id) ??
            load.load_type_id.replace(/_/g, ' ')}
        </span>
        <span className="marketplace-chip marketplace-chip--soft">
          {formatNumber(load.weight_kg)} kg
        </span>
      </p>

      <p className="meta">
        <strong className="label-caps">Needed by</strong> {formatRelativeTime(load.deadline)} ·{' '}
        {formatDateTime(load.deadline)}
      </p>

      {load.description ? (
        <p className="meta">{load.description}</p>
      ) : null}

      {fit ? <FitBadges fit={fit} showReasons={false} /> : null}

      <div className="row-actions">
        <Link className="button button--small" href={href}>
          View load
        </Link>
      </div>
    </li>
  )
}
