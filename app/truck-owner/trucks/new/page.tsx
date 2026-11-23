// The add-a-truck page: the existing truck form, opened from the fleet list and the overview.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { getLoadTypes } from '@/lib/queries/load-types'
import { TruckForm } from '../../truck-form'

export const dynamic = 'force-dynamic'

export default async function NewTruckPage() {
  await requireProfile('truck_owner')

  const { data: loadTypes, error } = await getLoadTypes()

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Add a truck</h2>
            <p className="meta">
              Enter the plate number and capacity, then tick the load types the
              truck can carry.
            </p>
          </div>

          <Link className="button button--secondary" href="/truck-owner/trucks">
            Back to my trucks
          </Link>
        </div>

        <TruckForm loadTypes={loadTypes} />
      </section>
    </>
  )
}
