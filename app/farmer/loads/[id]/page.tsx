// Farmer load detail: the ranked trucks that can carry this load and the ones that cannot.

import Link from 'next/link'
import { DriverCard } from '@/app/components/driver-card'
import { FillMeter } from '@/app/components/fill-meter'
import { FormMessage } from '@/app/components/form-message'
import { PriceQuote } from '@/app/components/price-quote'
import { requireProfile } from '@/lib/dashboard'
import { formatDate, formatDateTime, formatNumber } from '@/lib/format'
import { findMatches } from '@/lib/matching/engine'
import { getFarmerLoad } from '@/lib/queries/loads'
import {
  getCompatibility,
  getFarmerRequests,
  getOpenTrips,
} from '@/lib/queries/matches'
import { attachQuotes } from '@/lib/pricing/quote'
import { RequestTruckForm } from './request-truck-form'

export const dynamic = 'force-dynamic'

export default async function FarmerLoadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const { id } = await params
  const { sort } = await searchParams
  const { profile } = await requireProfile('farmer')

  const [loadResult, tripsResult, compatibilityResult, requestsResult] =
    await Promise.all([
      getFarmerLoad(profile.id, id),
      getOpenTrips(),
      getCompatibility(),
      getFarmerRequests(),
    ])

  const load = loadResult.data
  const errors = [
    loadResult.error,
    tripsResult.error,
    compatibilityResult.error,
    requestsResult.error,
  ].filter((error): error is string => Boolean(error))

  if (!load) {
    return (
      <div>
        <header className="page-header">
          <h1>Load not found</h1>
          <Link href="/farmer/loads">Back to my loads</Link>
        </header>

        {errors.length > 0 ? (
          <FormMessage kind="error">{errors.join(' ')}</FormMessage>
        ) : (
          <FormMessage kind="error">
            This load was not found, or it does not belong to you.
          </FormMessage>
        )}
      </div>
    )
  }

  // Trips the farmer already asked for are shown with their status instead of
  // a second request form.
  // Only a live request hides the form. A declined request can be asked
  // again, so the farmer keeps the button. The requests come back newest
  // first, so the first live request for a trip is the one to show.
  const requestsByTrip = new Map<string, (typeof requestsResult.data)[number]>()

  for (const request of requestsResult.data) {
    if (request.load_id !== load.id) continue
    if (request.status !== 'pending' && request.status !== 'accepted') continue
    if (requestsByTrip.has(request.trip_id)) continue

    requestsByTrip.set(request.trip_id, request)
  }

  const candidateTrips = tripsResult.data

  // A trip that is no longer open (it filled up when the request was
  // accepted) drops out of the candidate list, but the farmer still needs to
  // see the request and what happened to it.
  const requestsForClosedTrips = requestsResult.data.filter(
    (request) =>
      request.load_id === load.id &&
      !candidateTrips.some((trip) => trip.id === request.trip_id),
  )

  const { matches, rejected } = findMatches(
    {
      id: load.id,
      load_type_id: load.load_type_id,
      weight_kg: load.weight_kg,
      origin: load.origin,
      destination: load.destination,
      deadline: load.deadline,
    },
    candidateTrips,
    compatibilityResult.data,
  )

  // Every truck that has a full-truck price gets the share of that price
  // this load would pay. The engine is not touched by it: it only says how
  // much a load costs.
  const quotedMatches = attachQuotes(matches, {
    weight_kg: load.weight_kg,
    origin: load.origin,
    destination: load.destination,
  })

  // The farmer may look at the trucks that fit by the ranking of the engine
  // or by the price, cheapest first. A truck without a price has no place in
  // a price list, so it stays at the end.
  const cheapestFirst = sort === 'price'

  const shownMatches = cheapestFirst
    ? [
        ...quotedMatches.filter((match) => match.quote),
        ...quotedMatches.filter((match) => !match.quote),
      ].sort((a, b) => {
        if (!a.quote || !b.quote) return 0

        return a.quote.quote.quote - b.quote.quote.quote
      })
    : quotedMatches

  return (
    <div>
      <header className="page-header">
        <div>
          <h1>
            {load.load_type_name || 'Load'}: {load.origin} to {load.destination}
          </h1>
          <p className="subtitle">
            {formatNumber(load.weight_kg)} kg
            {load.deadline ? ` · deadline ${formatDate(load.deadline)}` : ''}
          </p>
        </div>
        <Link href="/farmer/loads">Back to my loads</Link>
      </header>

      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <h2>Trucks that can carry this load</h2>

        <div className="row-actions sort-toggle">
          <Link
            className={`button button--small ${
              cheapestFirst ? 'button--secondary' : ''
            }`}
            href={`/farmer/loads/${load.id}?sort=best`}
          >
            Best match first
          </Link>
          <Link
            className={`button button--small ${
              cheapestFirst ? '' : 'button--secondary'
            }`}
            href={`/farmer/loads/${load.id}?sort=price`}
          >
            Cheapest first
          </Link>
        </div>

        {shownMatches.length === 0 ? (
          <p className="empty">
            No open truck fits this load at the moment. Check back later, or
            adjust the route and weight of your load.
          </p>
        ) : (
          <ul className="list">
            {shownMatches.map((match) => {
              const request = requestsByTrip.get(match.trip.id)
              const capacityKg = match.trip.truck_capacity_kg ?? 0
              const bookedKg = Math.max(
                0,
                capacityKg - match.trip.remaining_capacity_kg,
              )
              const sharing = match.trip.accepted_load_count ?? 0

              return (
                <li className="card-row" key={match.trip.id}>
                  <div>
                    <strong>
                      {match.trip.origin} to {match.trip.destination}
                    </strong>
                    <p className="meta">
                      {match.trip.via_states.length > 0
                        ? `via ${match.trip.via_states.join(', ')} · `
                        : ''}
                      departs {formatDateTime(match.trip.departs_at)} ·{' '}
                      {formatNumber(match.trip.remaining_capacity_kg)} kg space left
                    </p>
                    <p className="meta">{match.why}</p>

                    {match.trip.driver ? (
                      <DriverCard driver={match.trip.driver} />
                    ) : null}

                    {capacityKg > 0 ? (
                      <FillMeter bookedKg={bookedKg} capacityKg={capacityKg} />
                    ) : null}

                    {sharing > 0 ? (
                      <p className="meta">
                        {sharing} other {sharing === 1 ? 'load' : 'loads'} already
                        share this truck
                      </p>
                    ) : null}

                    {match.quote ? (
                      <PriceQuote quote={match.quote.quote} title="Your share" />
                    ) : null}

                    {request ? (
                      <p className="meta">
                        Request sent ·{' '}
                        <span className={`badge badge--${request.status}`}>
                          {request.status}
                        </span>
                      </p>
                    ) : null}
                  </div>

                  <div className="row-actions">
                    {request ? null : (
                      <RequestTruckForm
                        loadId={load.id}
                        tripId={match.trip.id}
                        quote={match.quote ? match.quote.quote : null}
                      />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {requestsForClosedTrips.length > 0 ? (
        <section className="section">
          <h2>Requests on trucks that are no longer open</h2>

          <ul className="list">
            {requestsForClosedTrips.map((request) => (
              <li className="card-row" key={request.id}>
                <div>
                  <strong>
                    {request.trip_origin} to {request.trip_destination}
                  </strong>
                  <p className="meta">
                    departs {formatDateTime(request.trip_departs_at)}
                  </p>
                  <span className={`badge badge--${request.status}`}>
                    {request.status}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {rejected.length > 0 ? (
        <section className="section">
          <details className="details">
            <summary>
              Trucks that did not match ({rejected.length})
            </summary>

            <ul className="list">
              {rejected.map((entry) => (
                <li className="card-row" key={entry.trip.id}>
                  <div>
                    <strong>
                      {entry.trip.origin} to {entry.trip.destination}
                    </strong>
                    <p className="meta">
                      departs {formatDateTime(entry.trip.departs_at)} ·{' '}
                      {formatNumber(entry.trip.remaining_capacity_kg)} kg space left
                    </p>
                    <p className="meta">{entry.reason}</p>
                  </div>
                </li>
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  )
}
