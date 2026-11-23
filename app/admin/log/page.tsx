// The log of the admin actions, the newest one first.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireAdmin } from '@/lib/admin/access'
import { formatDateTime } from '@/lib/format'
import { getAdminActions } from '@/lib/queries/admin'

export const dynamic = 'force-dynamic'

export default async function AdminLogPage() {
  await requireAdmin()

  const { data, error } = await getAdminActions()

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <h2>Admin log</h2>

        {data.length === 0 ? (
          <p className="empty">Nothing has been done by an admin yet.</p>
        ) : (
          <ul className="list">
            {data.map((action) => (
              <li className="card-row" key={action.id}>
                <div>
                  <strong>{action.action.replace(/_/g, ' ')}</strong>
                  <p className="meta">
                    {action.admin_name} · {formatDateTime(action.created_at)}
                  </p>
                  <p className="meta">{action.note}</p>
                </div>

                <div className="row-actions">
                  {action.match_id ? (
                    <Link
                      className="button button--secondary button--small"
                      href={`/admin/shipments/${action.match_id}`}
                    >
                      Open shipment
                    </Link>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
