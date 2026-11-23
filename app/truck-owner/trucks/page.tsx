// The truck owner's trucks: the fleet with capacity and load types, delete buttons and the add-truck link.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatNumber } from '@/lib/format'
import { getOwnerTrucks } from '@/lib/queries/trucks'
import { DeleteTruckButton } from '../delete-truck-button'

export const dynamic = 'force-dynamic'

export default async function TruckOwnerTrucksPage() {
  const { profile } = await requireProfile('truck_owner')
  const { data: trucks, error } = await getOwnerTrucks(profile.id)

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>My trucks</h2>
            <p className="meta">
              {trucks.length} {trucks.length === 1 ? 'truck' : 'trucks'} in your
              fleet
            </p>
          </div>

          <Link className="button" href="/truck-owner/trucks/new">
            Add a truck
          </Link>
        </div>

        {trucks.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              You have not added a truck yet. Add one with its plate number,
              capacity and the load types it can carry.
            </p>
            <Link className="button" href="/truck-owner/trucks/new">
              Add a truck
            </Link>
          </div>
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
    </>
  )
}
