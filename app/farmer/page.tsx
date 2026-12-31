// Farmer overview: the summary strip, what needs action, the latest activity
// and the profile section.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { MyProfile } from '@/app/components/my-profile'
import { OfferActions } from '@/app/marketplace/offer-actions'
import { requireProfile } from '@/lib/dashboard'
import { summarizeFarmerDashboard } from '@/lib/farmer/summary'
import { formatDateTime } from '@/lib/format'
import { getFarmerSummaryData } from '@/lib/queries/farmer-summary'
import { PayNowButton } from './pay-now-button'

export const dynamic = 'force-dynamic'

export default async function FarmerOverviewPage() {
  const { user, profile } = await requireProfile('farmer')
  const { data, error } = await getFarmerSummaryData(profile.id)
  const summary = summarizeFarmerDashboard(data)

  // Escrow becomes the hero number when there is money held; the shipments in
  // progress count still stays visible as the fourth quiet figure.
  const escrowIsHero = summary.escrowKobo > 0
  const heroLabel = escrowIsHero
    ? 'Money held in escrow'
    : 'Shipments in progress'
  const heroValue = escrowIsHero
    ? summary.escrowLabel
    : String(summary.inProgress)

  const quietFigures = [
    { label: 'Open loads', value: String(summary.openLoads) },
    { label: 'Pending requests', value: String(summary.pendingRequests) },
    { label: 'Delivered', value: String(summary.delivered) },
    ...(escrowIsHero
      ? [
          {
            label: 'Shipments in progress',
            value: String(summary.inProgress),
          },
        ]
      : []),
  ]

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section dashboard-summary" aria-label="At a glance">
        <div className="dashboard-summary__main">
          <p className="dashboard-summary__label">{heroLabel}</p>
          <p className="dashboard-summary__value">{heroValue}</p>
        </div>

        <dl className="dashboard-summary__figures">
          {quietFigures.map((figure) => (
            <div className="dashboard-summary__figure" key={figure.label}>
              <dt>{figure.label}</dt>
              <dd>{figure.value}</dd>
            </div>
          ))}
        </dl>

        <div className="dashboard-summary__action">
          <Link className="button" href="/farmer/loads/new">
            Post a load
          </Link>
        </div>
      </section>

      <section className="section dashboard-action-needed">
        <h2>Action needed</h2>

        {summary.actionNeeded.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              Nothing is waiting for you right now. Accepted requests that need
              a payment and loads that have arrived will appear here.
            </p>
            <Link className="button button--secondary" href="/farmer/loads">
              View my loads
            </Link>
          </div>
        ) : (
          <ul className="list">
            {summary.actionNeeded.map((item) => (
              <li className="card-row" key={`${item.kind}-${item.matchId}`}>
                <div>
                  <strong>{item.title}</strong>
                  <p className="meta">{item.detail}</p>
                  {item.amountLabel ? (
                    <p className="meta">{item.amountLabel}</p>
                  ) : null}
                </div>

                <div className="row-actions">
                  {item.kind === 'offer' ? (
                    <OfferActions matchId={item.matchId} />
                  ) : item.kind === 'payment' ? (
                    <PayNowButton matchId={item.matchId} />
                  ) : (
                    <Link
                      className="button button--small"
                      href={`/shipments/${item.matchId}`}
                    >
                      Confirm delivery
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section dashboard-activity-section">
        <h2>Recent activity</h2>

        {summary.activity.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No activity yet. Post a load and ask a truck owner to carry it to
              start the story.
            </p>
            <Link className="button" href="/farmer/loads/new">
              Post a load
            </Link>
          </div>
        ) : (
          <ul className="activity-list">
            {summary.activity.map((item) => (
              <li className="activity-item" key={item.id}>
                <div>
                  <p className="activity-item__label">{item.label}</p>
                  <p className="meta">{item.detail}</p>
                </div>
                <time className="activity-item__time" dateTime={item.at}>
                  {formatDateTime(item.at)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <MyProfile
        profile={profile}
        email={user.email}
        title="My profile"
        description="This is how truck owners see you when you ask them to carry a load."
      />
    </>
  )
}
