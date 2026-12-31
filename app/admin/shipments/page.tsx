// The list of every shipment of the app, with the filters, the search and the paging.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireAdmin } from '@/lib/admin/access'
import { formatDateTime, formatKobo, formatNaira } from '@/lib/format'
import { payoutLabel } from '@/lib/payments/payout'
import { getAdminShipments } from '@/lib/queries/admin'
import { STAGE_LABELS, type ShipmentStage } from '@/lib/shipments/stages'

export const dynamic = 'force-dynamic'

const PAGE_SIZE = 20

const PAYOUT_STATUSES = [
  ['held', 'Held'],
  ['released', 'Payout approved'],
  ['refunded', 'Refund approved or sent'],
  ['disputed', 'Under review'],
]

const STAGES: ShipmentStage[] = [
  'picked_up',
  'in_transit',
  'arrived',
  'delivered',
  'disputed',
]

export default async function AdminShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requireAdmin()

  const params = await searchParams

  const payoutStatus = readParam(params.payout)
  const stage = readParam(params.stage)
  const reference = readParam(params.q)
  const page = Math.max(1, Number(readParam(params.page) ?? '1') || 1)

  const { data, error } = await getAdminShipments({
    payoutStatus: payoutStatus || undefined,
    stage: stage || undefined,
    reference: reference || undefined,
  })

  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const first = (currentPage - 1) * PAGE_SIZE
  const rows = data.slice(first, first + PAGE_SIZE)

  const query = { payout: payoutStatus, stage, q: reference }

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <h2>Shipments</h2>

        <form className="table-filters" method="get" action="/admin/shipments">
          <div className="field">
            <label htmlFor="payout">Payout status</label>
            <select defaultValue={payoutStatus} id="payout" name="payout">
              <option value="">All</option>
              {PAYOUT_STATUSES.map(([status, label]) => (
                <option key={status} value={status}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="stage">Stage</label>
            <select defaultValue={stage} id="stage" name="stage">
              <option value="">All</option>
              <option value="not_started">Not started</option>
              {STAGES.map((value) => (
                <option key={value} value={value}>
                  {STAGE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="q">Payment reference</label>
            <input
              defaultValue={reference}
              id="q"
              name="q"
              placeholder="naf-..."
              type="search"
            />
          </div>

          <div className="row-actions">
            <button className="button" type="submit">
              Filter
            </button>
          </div>
        </form>

        <p className="meta">
          {data.length} shipment{data.length === 1 ? '' : 's'} · page{' '}
          {currentPage} of {totalPages}
        </p>

        {rows.length === 0 ? (
          <p className="empty">No shipment matches these filters.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Shipment</th>
                  <th>Load and route</th>
                  <th>Farmer</th>
                  <th>Truck owner</th>
                  <th>Price</th>
                  <th>Payment</th>
                  <th>Payout</th>
                  <th>Stage</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((shipment) => (
                  <tr key={shipment.id}>
                    <td>
                      <Link href={`/admin/shipments/${shipment.id}`}>
                        {shipment.load_type || 'Load'}
                      </Link>
                      <p className="meta">{formatDateTime(shipment.created_at)}</p>
                    </td>
                    <td>
                      {shipment.load_origin} to {shipment.load_destination}
                      <p className="meta">
                        {shipment.trip_origin} to {shipment.trip_destination}
                        {shipment.plate_number ? ` · ${shipment.plate_number}` : ''}
                      </p>
                    </td>
                    <td>{shipment.farmer_name}</td>
                    <td>{shipment.owner_name}</td>
                    <td>
                      {shipment.price ? formatNaira(shipment.price) : '—'}
                    </td>
                    <td>
                      {shipment.payment ? (
                        <>
                          <span className={`badge badge--${shipment.payment.status}`}>
                            {shipment.payment.status}
                          </span>
                          <p className="meta">{shipment.payment.reference}</p>
                        </>
                      ) : (
                        <span className="meta">no payment</span>
                      )}
                    </td>
                    <td>
                      {shipment.payment ? (
                        <>
                          <span
                            className={`badge badge--${shipment.payment.payout_status}`}
                          >
                            {payoutLabel(shipment.payment)}
                          </span>
                          <p className="meta">
                            {formatKobo(shipment.payment.amount_kobo)}
                          </p>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <span className="badge badge--stage">
                        {shipment.stage_label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination">
          {currentPage > 1 ? (
            <Link
              className="button button--secondary button--small"
              href={hrefFor(query, currentPage - 1)}
            >
              Previous
            </Link>
          ) : (
            <span className="meta">Previous</span>
          )}

          <span className="meta">
            Page {currentPage} of {totalPages}
          </span>

          {currentPage < totalPages ? (
            <Link
              className="button button--secondary button--small"
              href={hrefFor(query, currentPage + 1)}
            >
              Next
            </Link>
          ) : (
            <span className="meta">Next</span>
          )}
        </div>
      </section>
    </>
  )
}

// One value of the query string, no matter if it comes once or many times.
function readParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim()

  return (value ?? '').trim()
}

// The link to another page of the same list, with the filters kept.
function hrefFor(
  query: { payout: string; stage: string; q: string },
  page: number,
): string {
  const params = new URLSearchParams()

  if (query.payout) params.set('payout', query.payout)
  if (query.stage) params.set('stage', query.stage)
  if (query.q) params.set('q', query.q)
  if (page > 1) params.set('page', String(page))

  const search = params.toString()

  return search ? `/admin/shipments?${search}` : '/admin/shipments'
}
