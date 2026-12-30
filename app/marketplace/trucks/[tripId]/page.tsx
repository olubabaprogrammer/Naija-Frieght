// One truck on the marketplace: the full route and map, the truck, the fit
// against a farmer's load, the price and the request.

import Link from 'next/link'
import { FillMeter } from '@/app/components/fill-meter'
import { FormMessage } from '@/app/components/form-message'
import { RouteMapClient } from '@/app/components/route-map-client'
import { requireProfile } from '@/lib/dashboard'
import {
  formatDateTime,
  formatNaira,
  formatNumber,
  formatRelativeTime,
} from '@/lib/format'
import { buildFit, type FitResult } from '@/lib/marketplace/fit'
import {
  farmerLoadToMatchLoad,
  tripToMatchTrip,
} from '@/lib/marketplace/view'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getFarmerLoads } from '@/lib/queries/loads'
import {
  getMarketplaceTrip,
  getMatchBetween,
} from '@/lib/queries/marketplace'
import { getCompatibility } from '@/lib/queries/matches'
import { FitBadges } from '../../fit-badges'
import { OfferActions } from '../../offer-actions'
import { PersonChip } from '../../person-chip'
import { RouteLine } from '../../route-line'
import { MarketplaceRequestForm } from '../../request-form'

export const dynamic = 'force-dynamic'

export default async function MarketplaceTruckPage({
  params,
  searchParams,
}: {
  params: Promise<{ tripId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { tripId } = await params
  const raw = await searchParams
  const { profile } = await requireProfile()

  const tripResult = await getMarketplaceTrip(tripId)
  const trip = tripResult.data

  if (!trip) {
    return (
      <section className="section">
        <FormMessage kind="error">
          {tripResult.error ??
            'This truck is not open any more, or it was not found.'}
        </FormMessage>
        <Link className="button button--secondary" href="/marketplace/trucks">
          Back to the trucks
        </Link>
      </section>
    )
  }

  const [loadTypesResult, compatibilityResult] = await Promise.all([
    getLoadTypes(),
    getCompatibility(),
  ])

  const loadsResult =
    profile.role === 'farmer'
      ? await getFarmerLoads(profile.id)
      : { data: [], error: null }

  const openLoads = loadsResult.data.filter((load) => load.status === 'open')
  const wantedLoadId = firstValue(raw.for_load)
  const selectedLoad =
    openLoads.find((load) => load.id === wantedLoadId) ?? openLoads[0] ?? null

  const fit: FitResult | null = selectedLoad
    ? buildFit(
        farmerLoadToMatchLoad(selectedLoad),
        tripToMatchTrip(trip),
        compatibilityResult.data,
      )
    : null

  const matchResult = selectedLoad
    ? await getMatchBetween(selectedLoad.id, trip.id)
    : { data: null, error: null }
  const match = matchResult.data
  const live = match !== null && ['pending', 'accepted'].includes(match.status)

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const errors = [
    loadTypesResult.error,
    compatibilityResult.error,
    loadsResult.error,
    matchResult.error,
  ].filter((error): error is string => Boolean(error))

  const bookedKg = Math.max(0, trip.truck_capacity_kg - trip.remaining_capacity_kg)
  const canAct = profile.role === 'farmer' && !trip.is_mine && selectedLoad

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>
              Truck from {trip.origin} to {trip.destination}
            </h2>
            <p className="meta">
              Departs {formatRelativeTime(trip.departs_at)} ·{' '}
              {formatDateTime(trip.departs_at)}
            </p>
          </div>

          <Link className="button button--secondary" href="/marketplace/trucks">
            Back to the trucks
          </Link>
        </div>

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

        <FillMeter bookedKg={bookedKg} capacityKg={trip.truck_capacity_kg} />

        <div className="grid-2">
          <div>
            <p className="meta">
              <strong className="label-caps">Remaining capacity:</strong>{' '}
              {formatNumber(trip.remaining_capacity_kg)} kg of{' '}
              {formatNumber(trip.truck_capacity_kg)} kg
            </p>
            <p className="meta">
              <strong className="label-caps">Vehicle:</strong> {trip.vehicle_type ?? 'Truck'}
            </p>
            <p className="meta">
              <strong className="label-caps">Loads already booked:</strong> {trip.accepted_load_count}
            </p>
            <p className="meta">
              <strong className="label-caps">Full-truck price:</strong>{' '}
              {trip.full_truck_price !== null
                ? formatNaira(trip.full_truck_price)
                : 'not set'}
            </p>
          </div>

          <div>
            <p className="meta">
              <strong className="label-caps">Carries:</strong>{' '}
              {trip.truck_load_type_ids.length > 0
                ? trip.truck_load_type_ids
                    .map((typeId) => loadTypeNames.get(typeId) ?? typeId)
                    .join(', ')
                : 'no load type set'}
            </p>
            <p className="meta">
              <strong className="label-caps">Already on board:</strong>{' '}
              {trip.accepted_load_type_ids.length > 0
                ? trip.accepted_load_type_ids
                    .map((typeId) => loadTypeNames.get(typeId) ?? typeId)
                    .join(', ')
                : 'nothing'}
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <h2 className="label-caps">The route on the map</h2>
        <RouteMapClient
          origin={trip.origin}
          viaStates={trip.via_states}
          destination={trip.destination}
          stage={null}
        />
      </section>

      <section className="section">
        <h2 className="label-caps">How this truck fits your load</h2>

        {profile.role !== 'farmer' ? (
          <p className="meta">
            Only a farmer can ask a truck to carry a load. Switch to a farmer
            account to request this truck.
          </p>
        ) : trip.is_mine ? (
          <p className="meta">
            This is your own trip. Post new loads on the Loads waiting board or
            wait for a farmer to ask for it.
          </p>
        ) : openLoads.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              You have no open load yet. Post a load first, then come back to
              see how well this truck fits it.
            </p>
            <Link className="button" href="/farmer/loads/new">
              Post a load
            </Link>
          </div>
        ) : (
          <>
            <form
              className="marketplace-selection"
              method="get"
              action={`/marketplace/trucks/${trip.id}`}
            >
              <label className="price-label" htmlFor="detail-for-load">
                For which of my loads?
              </label>
              <select
                id="detail-for-load"
                name="for_load"
                defaultValue={selectedLoad?.id ?? ''}
              >
                {openLoads.map((load) => (
                  <option key={load.id} value={load.id}>
                    {loadTypeNames.get(load.load_type_id) ?? load.load_type_id} ·{' '}
                    {load.origin} to {load.destination} ·{' '}
                    {formatNumber(load.weight_kg)} kg
                  </option>
                ))}
              </select>
              <button className="button button--small" type="submit">
                Show fit
              </button>
            </form>

            {fit ? (
              <>
                <FitBadges fit={fit} />

                {fit.blocking.includes('load_type') ? (
                  <FormMessage kind="error">
                    This truck does not carry this load type. You may still ask,
                    but the owner cannot accept an impossible load.
                  </FormMessage>
                ) : null}

                {fit.blocking.includes('capacity') ? (
                  <FormMessage kind="error">
                    This load is heavier than the space left on the truck. You
                    may still ask, but the owner cannot accept an impossible
                    load.
                  </FormMessage>
                ) : null}

                {fit.warnings.includes('route') ? (
                  <FormMessage kind="warning">
                    This truck&apos;s route does not cover your load; the driver
                    may decline.
                  </FormMessage>
                ) : null}

                {fit.warnings.includes('deadline') ? (
                  <FormMessage kind="warning">
                    The truck leaves after the deadline of your load; the driver
                    may decline.
                  </FormMessage>
                ) : null}

                {fit.warnings.includes('mixing') ? (
                  <FormMessage kind="warning">
                    This load cannot travel with what is already booked, so the
                    driver cannot accept it.
                  </FormMessage>
                ) : null}
              </>
            ) : null}
          </>
        )}

        {live && match ? (
          <div className="marketplace-existing">
            <p className="meta">
              <strong className="label-caps">Status:</strong>{' '}
              <span className={`badge badge--${match.status}`}>
                {match.status}
              </span>{' '}
              {match.initiated_by === 'truck_owner'
                ? 'This driver offered the trip for your load.'
                : 'You already asked this truck for your load.'}
            </p>

            {match.initiated_by === 'truck_owner' && match.status === 'pending' ? (
              <OfferActions matchId={match.id} />
            ) : null}

            {match.status === 'accepted' ? (
              <Link className="button button--small" href="/farmer/requests">
                Go to my requests
              </Link>
            ) : null}
          </div>
        ) : canAct && selectedLoad && fit ? (
          <div className="marketplace-action">
            {match?.status === 'declined' ? (
              <p className="meta">
                Your earlier request for this load was declined. You can ask
                again.
              </p>
            ) : null}

            <MarketplaceRequestForm
              loadId={selectedLoad.id}
              tripId={trip.id}
              quote={fit.quote?.quote ?? null}
            />
          </div>
        ) : null}
      </section>
    </>
  )
}

function firstValue(value: string | string[] | undefined): string | null {
  const first = Array.isArray(value) ? value[0] : value

  return first?.trim() || null
}
