// The "Loads waiting" board: every open load with a future deadline, the
// filters and, for a truck owner, the fit against one of their open trips.

import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime } from '@/lib/format'
import { buildFit, type FitResult } from '@/lib/marketplace/fit'
import { parseMarketplaceParams } from '@/lib/marketplace/filters'
import {
  boardLoadToMatchLoad,
  tripToMatchTrip,
} from '@/lib/marketplace/view'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getBoardLoads, getMarketplaceTrip } from '@/lib/queries/marketplace'
import { getCompatibility } from '@/lib/queries/matches'
import { getOwnerTrips } from '@/lib/queries/trucks'
import { MarketplaceFilters } from '../filters'
import { LoadCard } from '../load-card'
import { MarketplacePagination } from '../pagination'
import { MarketplaceSelection } from '../selection'

export const dynamic = 'force-dynamic'

export default async function MarketplaceLoadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { profile } = await requireProfile()
  const params = parseMarketplaceParams(await searchParams, 'loads')

  const [loadTypesResult, compatibilityResult, boardResult] = await Promise.all([
    getLoadTypes(),
    getCompatibility(),
    getBoardLoads(params),
  ])

  const tripsResult =
    profile.role === 'truck_owner'
      ? await getOwnerTrips(profile.id)
      : { data: [], error: null }

  const openTrips = tripsResult.data.filter((trip) => trip.status === 'open')
  const selectedTrip =
    openTrips.find((trip) => trip.id === params.forTrip) ?? openTrips[0] ?? null

  const tripDetailResult = selectedTrip
    ? await getMarketplaceTrip(selectedTrip.id)
    : { data: null, error: null }

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const fitByLoad = new Map<string, FitResult>()

  if (tripDetailResult.data) {
    const tripForFit = tripToMatchTrip(tripDetailResult.data)

    for (const load of boardResult.data) {
      fitByLoad.set(
        load.id,
        buildFit(boardLoadToMatchLoad(load), tripForFit, compatibilityResult.data),
      )
    }
  }

  const errors = [
    loadTypesResult.error,
    compatibilityResult.error,
    boardResult.error,
    tripsResult.error,
    tripDetailResult.error,
  ].filter((error): error is string => Boolean(error))

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2 className="label-caps">Loads waiting</h2>
            <p className="meta">
              {boardResult.total}{' '}
              {boardResult.total === 1 ? 'open load' : 'open loads'} with a
              future deadline
            </p>
          </div>
        </div>

        <MarketplaceFilters
          tab="loads"
          params={params}
          loadTypes={loadTypesResult.data}
        />

        {profile.role === 'truck_owner' ? (
          <MarketplaceSelection
            tab="loads"
            params={params}
            param="for_trip"
            label="For which of my trips?"
            emptyHint="Post an open trip to see how well each load fits it."
            options={openTrips.map((trip) => ({
              id: trip.id,
              label: `${trip.origin} to ${trip.destination} · departs ${formatDateTime(trip.departs_at)}`,
            }))}
          />
        ) : null}

        {boardResult.data.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No open load matches these filters. Try another state, another
              date or clear the filters.
            </p>
          </div>
        ) : (
          <ul className="marketplace-grid">
            {boardResult.data.map((load) => (
              <LoadCard
                key={load.id}
                load={load}
                loadTypes={loadTypeNames}
                fit={fitByLoad.get(load.id) ?? null}
                selectedTripId={selectedTrip?.id ?? null}
              />
            ))}
          </ul>
        )}

        <MarketplacePagination
          tab="loads"
          params={params}
          total={boardResult.total}
        />
      </section>
    </>
  )
}
