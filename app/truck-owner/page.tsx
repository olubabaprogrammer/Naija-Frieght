// Truck owner overview: the welcome, the stat cards, what needs action and the latest activity.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { MyProfile } from '@/app/components/my-profile'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime } from '@/lib/format'
import { getTruckOwnerSummaryData } from '@/lib/queries/truck-owner-summary'
import { quoteForLoad } from '@/lib/pricing/quote'
import type { Quote } from '@/lib/pricing/share'
import { displayName } from '@/lib/profile/display-name'
import { summarizeTruckOwnerDashboard } from '@/lib/truck-owner/summary'
import { RequestActions } from './request-actions'

export const dynamic = 'force-dynamic'

export default async function TruckOwnerOverviewPage() {
  const { user, profile } = await requireProfile('truck_owner')
  const { data, error } = await getTruckOwnerSummaryData(profile.id)
  const summary = summarizeTruckOwnerDashboard(data)
  const name = displayName(profile.full_name, user.email, profile.role)

  // A pending request on a trip with a full-truck price shows the system
  // quote: the price is worked out, not typed, when it is accepted.
  const quoteByMatch = new Map<string, Quote | null>()

  for (const match of data.matches) {
    const quote = quoteForLoad(
      {
        weight_kg: match.weight_kg,
        origin: match.load_origin,
        destination: match.load_destination,
      },
      {
        origin: match.trip_origin,
        destination: match.trip_destination,
        via_states: match.trip_via_states,
        full_truck_price: match.trip_full_truck_price,
        truck_capacity_kg: match.trip_truck_capacity_kg,
      },
    )

    quoteByMatch.set(match.id, quote ? quote.quote : null)
  }

  return (
    <>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      <section className="section dashboard-welcome">
        <div>
          <h2 className="dashboard-welcome__title">Welcome, {name}</h2>
          <p className="subtitle">
            Role: <span className="badge">Truck owner</span>
          </p>
        </div>

        <Link className="button" href="/truck-owner/trips/new">
          Post a trip
        </Link>
      </section>

      <section className="section">
        <h2>At a glance</h2>

        <div className="stat-grid">
          <div className="stat-card">
            <p className="stat-card__label">Trucks</p>
            <p className="stat-card__value">{summary.trucks}</p>
            <p className="stat-card__meta">In your fleet</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Open trips</p>
            <p className="stat-card__value">{summary.openTrips}</p>
            <p className="stat-card__meta">Waiting for loads</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Pending requests</p>
            <p className="stat-card__value">{summary.pendingRequests}</p>
            <p className="stat-card__meta">Waiting for your answer</p>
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
            <p className="stat-card__label">Money secured</p>
            <p className="stat-card__value">{summary.securedLabel}</p>
            <p className="stat-card__meta">Paid and held until delivery</p>
          </div>

          <div className="stat-card">
            <p className="stat-card__label">Payouts approved</p>
            <p className="stat-card__value">{summary.releasedLabel}</p>
            <p className="stat-card__meta">Approved to be sent to you</p>
          </div>
        </div>
      </section>

      <section className="section">
        <h2>Action needed</h2>

        {summary.actionNeeded.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              Nothing is waiting for you right now. New requests and paid
              shipments that need the next stage will appear here.
            </p>
            <Link className="button button--secondary" href="/truck-owner/trips">
              View my trips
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
                  {item.kind === 'request' ? (
                    <RequestActions
                      matchId={item.matchId}
                      quote={quoteByMatch.get(item.matchId) ?? null}
                    />
                  ) : (
                    <Link
                      className="button button--small"
                      href={`/shipments/${item.matchId}`}
                    >
                      Update shipment
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="section">
        <h2>Recent activity</h2>

        {summary.activity.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No activity yet. Post a trip so farmers can ask your truck to
              carry their loads.
            </p>
            <Link className="button" href="/truck-owner/trips/new">
              Post a trip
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
        title="My driver profile"
        description="This is what a farmer sees before booking your truck, so they know who is driving and how to call you."
        truckPlate={data.trucks[0]?.plate_number ?? null}
      />
    </>
  )
}
