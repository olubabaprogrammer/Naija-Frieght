// The post-a-load page: the existing load form, opened from the farmer dashboard and the load list.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { getLoadTypes } from '@/lib/queries/load-types'
import { LoadForm } from '../../load-form'

export const dynamic = 'force-dynamic'

export default async function NewFarmerLoadPage() {
  await requireProfile('farmer')

  const { data: loadTypes, error } = await getLoadTypes()

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Post a load</h2>
            <p className="meta">
              Say what the cargo is, how heavy it is, where it goes and when it
              has to arrive.
            </p>
          </div>

          <Link
            className="button button--secondary"
            href="/farmer/loads"
          >
            Back to my loads
          </Link>
        </div>

        <LoadForm loadTypes={loadTypes} />
      </section>
    </>
  )
}
