// One load on the marketplace: the full details and map, the fit against one
// of the truck owner's trips, the price and the offer.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { RouteMapClient } from '@/app/components/route-map-client'
import { requireProfile } from '@/lib/dashboard'
import {
  formatDateTime,
  formatNumber,
  formatRelativeTime,
} from '@/lib/format'
import { buildFit, type FitResult } from '@/lib/marketplace/fit'
import {
  boardLoadToMatchLoad,
  tripToMatchTrip,
} from '@/lib/marketplace/view'
import { getLoadTypes } from '@/lib/queries/load-types'
import {
  getMarketplaceLoad,
  getMarketplaceTrip,
  getMatchBetween,
} from '@/lib/queries/marketplace'
import { getCompatibility } from '@/lib/queries/matches'
import { getOwnerTrips } from '@/lib/queries/trucks'
import { CancelMatchButton } from '../../cancel-match-button'
import { FitBadges } from '../../fit-badges'
import { MarketplaceOfferForm } from '../../offer-form'
import { PersonChip } from '../../person-chip'
import { RouteLine } from '../../route-line'

export const dynamic = 'force-dynamic'

export default async function MarketplaceLoadPage({
  params,
  searchParams,
}: {
  params: Promise<{ loadId: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { loadId } = await params
  const raw = await searchParams
  const { profile } = await requireProfile()

  const loadResult = await getMarketplaceLoad(loadId)
  const load = loadResult.data

  if (!load) {
    return (
      <section className="section">
        <FormMessage kind="error">
          {loadResult.error ??
            'This load is not open any more, or it was not found.'}
        </FormMessage>
        <Link className="button button--secondary" href="/marketplace/loads">
          Back to the loads
        </Link>
      </section>
    )
  }

  const [loadTypesResult, compatibilityResult] = await Promise.all([
    getLoadTypes(),
    getCompatibility(),
  ])

  const tripsResult =
    profile.role === 'truck_owner'
      ? await getOwnerTrips(profile.id)
      : { data: [], error: null }

  const openTrips = tripsResult.data.filter((trip) => trip.status === 'open')
  const wantedTripId = firstValue(raw.for_trip)
  const selectedTrip =
    openTrips.find((trip) => trip.id === wantedTripId) ?? openTrips[0] ?? null

  const tripDetailResult = selectedTrip
    ? await getMarketplaceTrip(selectedTrip.id)
    : { data: null, error: null }
  const trip = tripDetailResult.data

  const fit: FitResult | null = trip
    ? buildFit(
        boardLoadToMatchLoad(load),
        tripToMatchTrip(trip),
        compatibilityResult.data,
      )
    : null

  const matchResult =
    trip
      ? await getMatchBetween(load.id, trip.id)
      : { data: null, error: null }
  const match = matchResult.data
  const live = match !== null && ['pending', 'accepted'].includes(match.status)

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const errors = [
    loadTypesResult.error,
    compatibilityResult.error,
    tripsResult.error,
    tripDetailResult.error,
    matchResult.error,
  ].filter((error): error is string => Boolean(error))

  const canAct =
    profile.role === 'truck_owner' && !load.is_mine && trip !== null && !live

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>
              Load from {load.origin} to {load.destination}
            </h2>
            <p className="meta">
              Needed by {formatRelativeTime(load.deadline)} ·{' '}
              {formatDateTime(load.deadline)}
            </p>
          </div>

          <Link className="button button--secondary" href="/marketplace/loads">
            Back to the loads
          </Link>
        </div>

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

        <div className="grid-2">
          <div>
            <p className="meta">
              <strong className="label-caps">Load type:</strong>{' '}
              {loadTypeNames.get(load.load_type_id) ?? load.load_type_id}
            </p>
            <p className="meta">
              <strong className="label-caps">Weight:</strong> {formatNumber(load.weight_kg)} kg
            </p>
            <p className="meta">
              <strong className="label-caps">Posted:</strong> {formatDateTime(load.created_at)}
            </p>
          </div>

          <div>
            {load.description ? (
              <p className="meta">{load.description}</p>
            ) : (
              <p className="meta">No description was given.</p>
            )}
          </div>
        </div>
      </section>

      <section className="section">
        <h2 className="label-caps">The route on the map</h2>
        <RouteMapClient
          origin={load.origin}
          viaStates={null}
          destination={load.destination}
          stage={null}
        />
      </section>

      <section className="section">
        <h2 className="label-caps">How this load fits your trip</h2>

        {profile.role !== 'truck_owner' ? (
          load.is_mine ? (
            <p className="meta">
              This is your own load. A driver can offer a trip for it from their
              side, and the offer appears on your Requests page.
            </p>
          ) : (
            <p className="meta">
              This load belongs to another farmer. Only a truck owner can offer
              a trip for it.
            </p>
          )
        ) : load.is_mine ? (
          <p className="meta">This is your own load.</p>
        ) : openTrips.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              You have no open trip yet. Post a trip first, then come back to
              see how well this load fits it.
            </p>
            <Link className="button" href="/truck-owner/trips/new">
              Post a trip
            </Link>
          </div>
        ) : (
          <>
            <form
              className="marketplace-selection"
              method="get"
              action={`/marketplace/loads/${load.id}`}
            >
              <label className="price-label" htmlFor="detail-for-trip">
                For which of my trips?
              </label>
              <select
                id="detail-for-trip"
                name="for_trip"
                defaultValue={selectedTrip?.id ?? ''}
              >
                {openTrips.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.origin} to {entry.destination} · departs{' '}
                    {formatDateTime(entry.departs_at)}
                  </option>
                ))}
              </select>
              <button className="button button--small" type="submit">
                Show fit
              </button>
            </form>

            {trip ? (
              <>
                <p className="meta">
                  Your trip goes {[trip.origin, ...trip.via_states, trip.destination].join(' to ')}{' '}
                  and has {formatNumber(trip.remaining_capacity_kg)} kg free.
                </p>

                {fit ? <FitBadges fit={fit} /> : null}

                {fit?.blocking.includes('load_type') ? (
                  <FormMessage kind="error">
                    Your truck does not carry this load type, so you can offer
                    it but the booking will be refused.
                  </FormMessage>
                ) : null}

                {fit?.blocking.includes('capacity') ? (
                  <FormMessage kind="error">
                    This load is heavier than the space left on your truck, so
                    you can offer it but the booking will be refused.
                  </FormMessage>
                ) : null}

                {fit?.warnings.includes('route') ? (
                  <FormMessage kind="warning">
                    Your route does not cover this load; the farmer may decline.
                  </FormMessage>
                ) : null}

                {fit?.warnings.includes('deadline') ? (
                  <FormMessage kind="warning">
                    Your truck leaves after the deadline of this load; the
                    farmer may decline.
                  </FormMessage>
                ) : null}

                {fit?.warnings.includes('mixing') ? (
                  <FormMessage kind="warning">
                    This load cannot travel with what is already booked, so the
                    booking will be refused.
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
                ? 'You offered one of your trips for this load.'
                : 'The farmer already asked one of your trips for this load.'}
            </p>

            {match.initiated_by === 'truck_owner' && match.status === 'pending' ? (
              <CancelMatchButton matchId={match.id} label="Cancel offer" />
            ) : null}

            {match.initiated_by === 'farmer' && match.status === 'pending' ? (
              <Link className="button button--small" href="/truck-owner/requests">
                Answer the request
              </Link>
            ) : null}

            {match.status === 'accepted' ? (
              <Link className="button button--small" href="/truck-owner/requests">
                Go to my requests
              </Link>
            ) : null}
          </div>
        ) : canAct && trip && fit ? (
          <div className="marketplace-action">
            {match?.status === 'declined' ? (
              <p className="meta">
                Your earlier offer for this load was declined. You can offer
                again.
              </p>
            ) : null}

            <MarketplaceOfferForm
              loadId={load.id}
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
