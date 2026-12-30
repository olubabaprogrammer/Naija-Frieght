// The admin overview: the numbers of the whole app and the open disputes.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireAdmin } from '@/lib/admin/access'
import { summarizeOverview } from '@/lib/admin/summary'
import { getAdminOverview } from '@/lib/queries/admin'

export const dynamic = 'force-dynamic'

export default async function AdminOverviewPage() {
  await requireAdmin()

  const { data, error } = await getAdminOverview()
  const summary = summarizeOverview(data)

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section">
        <h2>At a glance</h2>

        <div className="stat-grid">
          <div className="stat-card">
            <p className="stat-card__label">Users</p>
            <p className="stat-card__value">{summary.users.totalLabel}</p>
            <p className="stat-card__meta">
              {summary.users.lines.length > 0
                ? summary.users.lines
                    .map((line) => `${line.label}: ${line.countLabel}`)
                    .join(' · ')
                : 'No users yet'}
            </p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Active shipments</p>
            <p className="stat-card__value">{summary.shipments.activeLabel}</p>
            <p className="stat-card__meta">
              of {summary.shipments.totalLabel} shipments started
            </p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Money held</p>
            <p className="stat-card__value">{summary.money.held.amount}</p>
            <p className="stat-card__meta">
              {summary.money.held.percentageLabel} of the money that was paid
            </p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Payouts approved</p>
            <p className="stat-card__value">{summary.money.released.amount}</p>
            <p className="stat-card__meta">
              {summary.money.released.percentageLabel} of the money that was
              paid
            </p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Refunds approved</p>
            <p className="stat-card__value">{summary.money.refunded.amount}</p>
            <p className="stat-card__meta">
              {summary.money.refunded.percentageLabel} of the money that was
              paid
            </p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Disputed</p>
            <p className="stat-card__value">{summary.money.disputed.amount}</p>
            <p className="stat-card__meta">
              {summary.money.disputed.percentageLabel} of the money that was
              paid
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Open disputes</h2>

        <p className="meta">
          {summary.disputes.countLabel}{' '}
          {summary.disputes.count === 1 ? 'payment is' : 'payments are'}{' '}
          waiting for a decision, worth {summary.disputes.amount.amount}.
        </p>

        <p>
          <Link className="button" href="/admin/disputes">
            Open the dispute queue
          </Link>
        </p>
      </section>

      <section className="section">
        <h2>Shipments by stage</h2>

        {summary.shipments.lines.length === 0 ? (
          <p className="empty">No shipment has started yet.</p>
        ) : (
          <ul className="list">
            {summary.shipments.lines.map((line) => (
              <li className="card-row" key={line.key}>
                <div>
                  <strong>{line.label}</strong>
                  <p className="meta">
                    {line.countLabel} · {line.percentageLabel} of the shipments
                  </p>
                </div>

                <div className="row-actions">
                  <span className="badge badge--stage">{line.countLabel}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Requests, loads and trips</h2>

        <div className="grid-2">
          <div>
            <p className="meta">
              <strong>Matches:</strong> {summary.matches.totalLabel}
            </p>
            {summary.matches.lines.map((line) => (
              <p className="meta" key={line.key}>
                {line.label}: {line.countLabel}
              </p>
            ))}
          </div>

          <div>
            <p className="meta">
              <strong>Loads:</strong> {summary.loads.totalLabel}
            </p>
            {summary.loads.lines.map((line) => (
              <p className="meta" key={line.key}>
                {line.label}: {line.countLabel}
              </p>
            ))}
            <p className="meta">
              <strong>Trips:</strong> {summary.trips.totalLabel}
            </p>
            {summary.trips.lines.map((line) => (
              <p className="meta" key={line.key}>
                {line.label}: {line.countLabel}
              </p>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
