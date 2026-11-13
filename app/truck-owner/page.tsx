// Truck owner dashboard: manage the fleet, post trips and follow them.

import { LogoutButton } from '@/app/components/logout-button'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime, formatNumber } from '@/lib/format'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getOwnerTrucks, getOwnerTrips } from '@/lib/queries/trucks'
import { CancelTripButton } from './cancel-trip-button'
import { DeleteTruckButton } from './delete-truck-button'
import { TripForm } from './trip-form'
import { TruckForm } from './truck-form'

export const dynamic = 'force-dynamic'

export default async function TruckOwnerDashboard() {
  const { profile } = await requireProfile('truck_owner')

  const [loadTypesResult, trucksResult, tripsResult] = await Promise.all([
    getLoadTypes(),
    getOwnerTrucks(profile.id),
    getOwnerTrips(profile.id),
  ])

  const loadTypes = loadTypesResult.data
  const trucks = trucksResult.data
  const trips = tripsResult.data
  const errors = [
    loadTypesResult.error,
    trucksResult.error,
    tripsResult.error,
  ].filter((error): error is string => Boolean(error))

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>Welcome, {profile.full_name ?? 'truck owner'}</h1>
          <p className="subtitle">
            Role: <span className="badge">Truck owner</span>
          </p>
        </div>
        <LogoutButton />
      </header>

      {errors.length > 0 ? (
        <div className="alert alert--error">{errors.join(' ')}</div>
      ) : null}

      <section className="section">
        <h2>My trucks</h2>

        <TruckForm loadTypes={loadTypes} />

        {trucks.length === 0 ? (
          <p className="empty">No trucks yet. Add your first truck above.</p>
        ) : (
          <ul className="list">
            {trucks.map((truck) => (
              <li className="card-row" key={truck.id}>
                <div>
                  <strong>{truck.plate_number}</strong>
                  <p className="meta">
                    {formatNumber(truck.capacity_kg)} kg capacity
                    {truck.load_type_names.length > 0
                      ? ` · carries ${truck.load_type_names.join(', ')}`
                      : ' · no load types set'}
                  </p>
                </div>

                <div className="row-actions">
                  <DeleteTruckButton truckId={truck.id} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Post a trip</h2>

        <TripForm trucks={trucks} />

        {trips.length === 0 ? (
          <p className="empty">No trips posted yet.</p>
        ) : (
          <ul className="list">
            {trips.map((trip) => (
              <li className="card-row" key={trip.id}>
                <div>
                  <strong>
                    {trip.origin} to {trip.destination}
                  </strong>
                  <p className="meta">
                    {trip.plate_number} · departs {formatDateTime(trip.departs_at)} ·{' '}
                    {formatNumber(trip.remaining_capacity_kg)} kg remaining
                  </p>
                  <span className={`badge badge--${trip.status}`}>{trip.status}</span>
                </div>

                {trip.status === 'cancelled' ? null : (
                  <div className="row-actions">
                    <CancelTripButton tripId={trip.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
