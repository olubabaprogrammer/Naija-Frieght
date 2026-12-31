// The farmer's loads: the list with a status filter, the find-trucks link, cancel and the post button.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatDate, formatNumber } from '@/lib/format'
import { getFarmerLoads } from '@/lib/queries/loads'
import { CancelLoadButton } from '../cancel-load-button'

export const dynamic = 'force-dynamic'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'matched', label: 'Matched' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

type LoadFilter = (typeof FILTERS)[number]['value']

function readFilter(raw: string | string[] | undefined): LoadFilter {
  const value = Array.isArray(raw) ? raw[0] : raw

  return FILTERS.some((filter) => filter.value === value)
    ? (value as LoadFilter)
    : 'all'
}

export default async function FarmerLoadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { profile } = await requireProfile('farmer')
  const params = await searchParams
  const filter = readFilter(params.status)

  const { data: loads, error } = await getFarmerLoads(profile.id)
  const shownLoads =
    filter === 'all' ? loads : loads.filter((load) => load.status === filter)

  return (
    <div className="label-caps-scope">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2 className="label-caps">My loads</h2>
            <p className="meta">
              {shownLoads.length} {shownLoads.length === 1 ? 'load' : 'loads'} in
              this list
            </p>
          </div>

          <Link className="button" href="/farmer/loads/new">
            Post a load
          </Link>
        </div>

        <nav className="filter-tabs" aria-label="Filter loads by status">
          {FILTERS.map((entry) => (
            <Link
              className="filter-tab"
              key={entry.value}
              href={
                entry.value === 'all'
                  ? '/farmer/loads'
                  : `/farmer/loads?status=${entry.value}`
              }
              aria-current={filter === entry.value ? 'page' : undefined}
            >
              {entry.label}
            </Link>
          ))}
        </nav>

        {shownLoads.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              {filter === 'all'
                ? 'You have not posted a load yet. Post one to find a truck that can carry it.'
                : 'No load has this status yet. Try another filter or post a new load.'}
            </p>
            <Link className="button" href="/farmer/loads/new">
              Post a load
            </Link>
          </div>
        ) : (
          <ul className="list">
            {shownLoads.map((load) => (
              <li className="card-row" key={load.id}>
                <div>
                  <strong>
                    {load.load_type_name || 'Load'}: {load.origin} to{' '}
                    {load.destination}
                  </strong>
                  <p className="meta">
                    {formatNumber(load.weight_kg)} kg
                    {load.deadline
                      ? ` · deadline ${formatDate(load.deadline)}`
                      : ''}
                  </p>
                  {load.description ? (
                    <p className="meta">{load.description}</p>
                  ) : null}
                  <span className={`badge badge--${load.status}`}>
                    {load.status}
                  </span>
                </div>

                <div className="row-actions">
                  {load.status === 'open' ? (
                    <Link
                      className="button button--small"
                      href={`/farmer/loads/${load.id}`}
                    >
                      Find trucks
                    </Link>
                  ) : null}

                  {load.status === 'cancelled' ? null : (
                    <CancelLoadButton loadId={load.id} />
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
