// The truck owner's shipments: the paid shipments with their stage, payout state and the link to update the stage.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatKobo } from '@/lib/format'
import { getOwnerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'
import { getOwnerTrips } from '@/lib/queries/trucks'
import {
  currentStageLabel,
  type ShipmentEvent,
} from '@/lib/shipments/stages'

export const dynamic = 'force-dynamic'

function payoutLabel(payoutStatus: string): string {
  if (payoutStatus === 'released') return 'Payment released'
  if (payoutStatus === 'disputed') return 'Under review'
  if (payoutStatus === 'refunded') return 'Refunded'

  return 'Payment held'
}

export default async function TruckOwnerShipmentsPage() {
  const { profile } = await requireProfile('truck_owner')

  const tripsResult = await getOwnerTrips(profile.id)
  const requestsResult = await getOwnerRequests(
    tripsResult.data.map((trip) => trip.id),
  )
  const requests = requestsResult.data
  const matchIds = requests.map((request) => request.id)

  const [paymentsResult, eventsResult] = await Promise.all([
    getPaymentsForMatches(matchIds),
    getShipmentEventsForMatches(matchIds),
  ])

  const paymentByMatch = new Map(
    paymentsResult.data.map((payment) => [payment.match_id, payment]),
  )

  const eventsByMatch = new Map<string, ShipmentEvent[]>()

  for (const event of eventsResult.data) {
    const events = eventsByMatch.get(event.match_id) ?? []
    events.push({
      stage: event.stage,
      created_at: event.created_at,
      note: event.note,
    })
    eventsByMatch.set(event.match_id, events)
  }

  const shipments = requests.filter((request) => {
    const payment = paymentByMatch.get(request.id)

    return payment?.status === 'paid'
  })

  const errors = [
    tripsResult.error,
    requestsResult.error,
    paymentsResult.error,
    eventsResult.error,
  ].filter((value): value is string => Boolean(value))

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Shipments</h2>
            <p className="meta">
              {shipments.length}{' '}
              {shipments.length === 1 ? 'paid shipment' : 'paid shipments'}
            </p>
          </div>

          <Link className="button button--secondary" href="/truck-owner/requests">
            View my requests
          </Link>
        </div>

        {shipments.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No paid shipment yet. When a farmer pays for an accepted request,
              the shipment appears here so you can update its stage.
            </p>
            <Link className="button" href="/truck-owner/requests">
              Go to my requests
            </Link>
          </div>
        ) : (
          <ul className="list">
            {shipments.map((request) => {
              const payment = paymentByMatch.get(request.id)
              const events = eventsByMatch.get(request.id) ?? []
              const payoutStatus = payment?.payout_status ?? 'held'

              return (
                <li className="card-row" key={request.id}>
                  <div>
                    <strong>
                      {request.load_origin} to {request.load_destination}
                    </strong>
                    <p className="meta">
                      Truck from {request.trip_origin} to{' '}
                      {request.trip_destination}
                      {payment
                        ? ` · ${formatKobo(payment.amount_kobo)}`
                        : ''}
                    </p>
                    <p className="meta">
                      Stage:{' '}
                      <span className="badge badge--stage">
                        {currentStageLabel(events)}
                      </span>
                    </p>
                    <p className="meta">
                      Payout:{' '}
                      <span className={`badge badge--${payoutStatus}`}>
                        {payoutLabel(payoutStatus)}
                      </span>
                    </p>
                  </div>

                  <div className="row-actions">
                    <Link
                      className="button button--small"
                      href={`/shipments/${request.id}`}
                    >
                      Update stage
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
