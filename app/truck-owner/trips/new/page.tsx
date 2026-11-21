// The post-a-trip page: the existing trip form with the via states and the full-truck price.

import Link from 'next/link'
import { requireProfile } from '@/lib/dashboard'
import { getOwnerTrucks } from '@/lib/queries/trucks'
import { TripForm } from '../../trip-form'

export const dynamic = 'force-dynamic'

export default async function NewTripPage() {
  const { profile } = await requireProfile('truck_owner')
  const { data: trucks, error } = await getOwnerTrucks(profile.id)

  return (
    <>
      {error ? <div className="alert alert--error">{error}</div> : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Post a trip</h2>
            <p className="meta">
              Pick the truck, the route, the departure and the states it passes
              through.
            </p>
          </div>

          <Link className="button button--secondary" href="/truck-owner/trips">
            Back to my trips
          </Link>
        </div>

        {trucks.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              Add a truck to your fleet before you post a trip.
            </p>
            <Link className="button" href="/truck-owner/trucks/new">
              Add a truck
            </Link>
          </div>
        ) : (
          <TripForm trucks={trucks} />
        )}
      </section>
    </>
  )
}
