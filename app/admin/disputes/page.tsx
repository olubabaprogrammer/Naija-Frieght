// The queue of the disputed payments, the oldest one first.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireAdmin } from '@/lib/admin/access'
import { formatDateTime, formatKobo } from '@/lib/format'
import { getAdminDisputes } from '@/lib/queries/admin'

export const dynamic = 'force-dynamic'

export default async function AdminDisputesPage() {
  await requireAdmin()

  const { data, error } = await getAdminDisputes()

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <h2>Disputed payments</h2>

        {data.length === 0 ? (
          <p className="empty">No payment is waiting for a decision.</p>
        ) : (
          <ul className="list">
            {data.map((dispute) => (
              <li className="card-row" key={dispute.id}>
                <div>
                  <strong>
                    <Link href={`/admin/shipments/${dispute.match_id}`}>
                      {dispute.route}
                    </Link>
                  </strong>
                  <p className="meta">
                    {formatKobo(dispute.amount_kobo)} · reference{' '}
                    {dispute.reference}
                  </p>
                  <p className="meta">
                    {dispute.farmer_name} → {dispute.owner_name} · reported{' '}
                    {formatDateTime(dispute.created_at)}
                  </p>
                  {dispute.dispute_note ? (
                    <p className="meta">“{dispute.dispute_note}”</p>
                  ) : null}
                </div>

                <div className="row-actions">
                  <span className="badge badge--disputed">disputed</span>
                  <Link
                    className="button button--small"
                    href={`/admin/shipments/${dispute.match_id}`}
                  >
                    Resolve
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
