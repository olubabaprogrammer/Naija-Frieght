// The "Available trucks" board: every open truck in the future, the filters
// and, for a farmer, the fit against one of their open loads.

import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatNumber } from '@/lib/format'
import { buildFit, type FitResult } from '@/lib/marketplace/fit'
import { parseMarketplaceParams } from '@/lib/marketplace/filters'
import {
  farmerLoadToMatchLoad,
  tripToMatchTrip,
} from '@/lib/marketplace/view'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getFarmerLoads } from '@/lib/queries/loads'
import { getBoardTrips } from '@/lib/queries/marketplace'
import { getCompatibility } from '@/lib/queries/matches'
import { MarketplaceFilters } from '../filters'
import { MarketplacePagination } from '../pagination'
import { MarketplaceSelection } from '../selection'
import { TruckCard } from '../truck-card'

export const dynamic = 'force-dynamic'

export default async function MarketplaceTrucksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { profile } = await requireProfile()
  const params = parseMarketplaceParams(await searchParams, 'trucks')

  const [loadTypesResult, compatibilityResult, boardResult] = await Promise.all([
    getLoadTypes(),
    getCompatibility(),
    getBoardTrips(params),
  ])

  const loadsResult =
    profile.role === 'farmer'
      ? await getFarmerLoads(profile.id)
      : { data: [], error: null }

  const openLoads = loadsResult.data.filter((load) => load.status === 'open')
  const selectedLoad =
    openLoads.find((load) => load.id === params.forLoad) ?? openLoads[0] ?? null

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const fitByTrip = new Map<string, FitResult>()

  if (selectedLoad) {
    for (const trip of boardResult.data) {
      fitByTrip.set(
        trip.id,
        buildFit(
          farmerLoadToMatchLoad(selectedLoad),
          tripToMatchTrip(trip),
          compatibilityResult.data,
        ),
      )
    }
  }

  const errors = [
    loadTypesResult.error,
    compatibilityResult.error,
    boardResult.error,
    loadsResult.error,
  ].filter((error): error is string => Boolean(error))

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2 className="label-caps">Available trucks</h2>
            <p className="meta">
              {boardResult.total}{' '}
              {boardResult.total === 1 ? 'open truck' : 'open trucks'} leaving
              in the future
            </p>
          </div>
        </div>

        <MarketplaceFilters
          tab="trucks"
          params={params}
          loadTypes={loadTypesResult.data}
        />

        {profile.role === 'farmer' ? (
          <MarketplaceSelection
            tab="trucks"
            params={params}
            param="for_load"
            label="For which of my loads?"
            emptyHint="Post an open load to see how well each truck fits it."
            options={openLoads.map((load) => ({
              id: load.id,
              label: `${loadTypeNames.get(load.load_type_id) ?? load.load_type_id} · ${load.origin} to ${load.destination} · ${formatNumber(load.weight_kg)} kg`,
            }))}
          />
        ) : null}

        {boardResult.data.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No open truck matches these filters. Try another state, another
              date or clear the filters.
            </p>
          </div>
        ) : (
          <ul className="marketplace-grid">
            {boardResult.data.map((trip) => (
              <TruckCard
                key={trip.id}
                trip={trip}
                loadTypes={loadTypeNames}
                fit={fitByTrip.get(trip.id) ?? null}
                selectedLoadId={selectedLoad?.id ?? null}
              />
            ))}
          </ul>
        )}

        <MarketplacePagination
          tab="trucks"
          params={params}
          total={boardResult.total}
        />
      </section>
    </>
  )
}
