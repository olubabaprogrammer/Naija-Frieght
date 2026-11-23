// The truck owner's trips: the list with a status filter, the fill meter, the sharing loads, the earnings, cancel and the post button.

import Link from 'next/link'
import { FillMeter } from '@/app/components/fill-meter'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { getOwnerRequests } from '@/lib/queries/matches'
import { getOwnerTrips } from '@/lib/queries/trucks'
import { CancelTripButton } from '../cancel-trip-button'

export const dynamic = 'force-dynamic'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'full', label: 'Full' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

type TripFilter = (typeof FILTERS)[number]['value']

function readFilter(raw: string | string[] | undefined): TripFilter {
  const value = Array.isArray(raw) ? raw[0] : raw

  return FILTERS.some((filter) => filter.value === value)
    ? (value as TripFilter)
    : 'all'
}

export default async function TruckOwnerTripsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { profile } = await requireProfile('truck_owner')
  const params = await searchParams
  const filter = readFilter(params.status)

  const { data: trips, error } = await getOwnerTrips(profile.id)
  const requestsResult = await getOwnerRequests(trips.map((trip) => trip.id))

  // What every trip has booked on it: the loads that were accepted, the
  // kilogrammes they weigh and the money they bring in.
  const tripBookings = new Map<
    string,
    { count: number; bookedKg: number; earnings: number }
  >()

  for (const request of requestsResult.data) {
    if (request.status !== 'accepted') continue

    const booking = tripBookings.get(request.trip_id) ?? {
      count: 0,
      bookedKg: 0,
      earnings: 0,
    }

    booking.count += 1
    booking.bookedKg += request.weight_kg
    booking.earnings += request.agreed_price ?? request.offered_price ?? 0

    tripBookings.set(request.trip_id, booking)
  }

  const shownTrips =
    filter === 'all' ? trips : trips.filter((trip) => trip.status === filter)

  const errors = [error, requestsResult.error].filter(
    (value): value is string => Boolean(value),
  )

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Trips</h2>
            <p className="meta">
              {shownTrips.length} {shownTrips.length === 1 ? 'trip' : 'trips'} in
              this list
            </p>
          </div>

          <Link className="button" href="/truck-owner/trips/new">
            Post a trip
          </Link>
        </div>

        <nav className="filter-tabs" aria-label="Filter trips by status">
          {FILTERS.map((entry) => (
            <Link
              className="filter-tab"
              key={entry.value}
              href={
                entry.value === 'all'
                  ? '/truck-owner/trips'
                  : `/truck-owner/trips?status=${entry.value}`
              }
              aria-current={filter === entry.value ? 'page' : undefined}
            >
              {entry.label}
            </Link>
          ))}
        </nav>

        {shownTrips.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              {filter === 'all'
                ? 'You have not posted a trip yet. Post one so farmers can ask your truck to carry their loads.'
                : 'No trip has this status yet. Try another filter or post a new trip.'}
            </p>
            <Link className="button" href="/truck-owner/trips/new">
              Post a trip
            </Link>
          </div>
        ) : (
          <ul className="list">
            {shownTrips.map((trip) => {
              const booking = tripBookings.get(trip.id)
              const bookedKg = booking?.bookedKg ?? 0

              return (
                <li className="card-row" key={trip.id}>
                  <div>
                    <strong>
                      {trip.origin} to {trip.destination}
                    </strong>
                    <p className="meta">
                      {trip.via_states.length > 0
                        ? `via ${trip.via_states.join(', ')} · `
                        : ''}
                      {trip.plate_number} · departs{' '}
                      {formatDateTime(trip.departs_at)} ·{' '}
                      {formatNumber(trip.remaining_capacity_kg)} kg remaining
                    </p>

                    <FillMeter bookedKg={bookedKg} capacityKg={trip.capacity_kg} />

                    <p className="meta">
                      {booking?.count ?? 0}{' '}
                      {booking?.count === 1 ? 'load' : 'loads'} sharing this trip
                    </p>

                    <p className="meta">
                      Earnings so far {formatNaira(booking?.earnings ?? 0)}
                    </p>

                    <p className="meta">
                      {trip.full_truck_price
                        ? `Potential earnings ${formatNaira(trip.full_truck_price)} at full capacity`
                        : 'Potential earnings not set: post a full-truck price to show it.'}
                    </p>

                    <span className={`badge badge--${trip.status}`}>
                      {trip.status}
                    </span>
                  </div>

                  {trip.status === 'cancelled' ? null : (
                    <div className="row-actions">
                      <CancelTripButton tripId={trip.id} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
