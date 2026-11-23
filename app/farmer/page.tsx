// Farmer overview: the welcome, the stat cards, what needs action and the latest activity.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { MyProfile } from '@/app/components/my-profile'
import { OfferActions } from '@/app/marketplace/offer-actions'
import { requireProfile } from '@/lib/dashboard'
import { summarizeFarmerDashboard } from '@/lib/farmer/summary'
import { formatDateTime } from '@/lib/format'
import { displayName } from '@/lib/profile/display-name'
import { getFarmerSummaryData } from '@/lib/queries/farmer-summary'
import { PayNowButton } from './pay-now-button'

export const dynamic = 'force-dynamic'

export default async function FarmerOverviewPage() {
  const { user, profile } = await requireProfile('farmer')
  const { data, error } = await getFarmerSummaryData(profile.id)
  const summary = summarizeFarmerDashboard(data)
  const name = displayName(profile.full_name, user.email, profile.role)

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section dashboard-welcome">
        <div>
          <h2 className="dashboard-welcome__title">Welcome, {name}</h2>
          <p className="subtitle">
            Role: <span className="badge">Farmer</span>
          </p>
        </div>

        <Link className="button" href="/farmer/loads/new">
          Post a load
        </Link>
      </section>

      <section className="section">
        <h2>At a glance</h2>

        <div className="stat-grid">
          <div className="stat-card">
            <p className="stat-card__label">Open loads</p>
            <p className="stat-card__value">{summary.openLoads}</p>
            <p className="stat-card__meta">Waiting for a truck</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Pending requests</p>
            <p className="stat-card__value">{summary.pendingRequests}</p>
            <p className="stat-card__meta">Waiting for an answer</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Shipments in progress</p>
            <p className="stat-card__value">{summary.inProgress}</p>
            <p className="stat-card__meta">On the road now</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Delivered</p>
            <p className="stat-card__value">{summary.delivered}</p>
            <p className="stat-card__meta">Completed shipments</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Money held in escrow</p>
            <p className="stat-card__value">{summary.escrowLabel}</p>
            <p className="stat-card__meta">Released on delivery</p>
          </div>
        </div>
      </section>

      <section className="section">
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

      <MyProfile
        profile={profile}
        email={user.email}
        title="My profile"
        description="This is how truck owners see you when you ask them to carry a load."
      />

      <section className="section">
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
    </>
  )
}
