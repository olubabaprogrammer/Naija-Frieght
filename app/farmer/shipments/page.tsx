// The farmer's shipments: every paid shipment with its stage, its payout state and the track link.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { requireProfile } from '@/lib/dashboard'
import { formatKobo } from '@/lib/format'
import { getFarmerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'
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

export default async function FarmerShipmentsPage() {
  await requireProfile('farmer')

  const requestsResult = await getFarmerRequests()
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
    requestsResult.error,
    paymentsResult.error,
    eventsResult.error,
  ].filter((error): error is string => Boolean(error))

  return (
    <div className="label-caps-scope">
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2 className="label-caps">Shipments</h2>
            <p className="meta">
              {shipments.length}{' '}
              {shipments.length === 1 ? 'paid shipment' : 'paid shipments'}
            </p>
          </div>

          <Link className="button button--secondary" href="/farmer/requests">
            View my requests
          </Link>
        </div>

        {shipments.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No paid shipment yet. When you pay for an accepted request, the
              shipment appears here so you can follow it.
            </p>
            <Link className="button" href="/farmer/requests">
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
                      <span className="label-caps">Stage:</span>{' '}
                      <span className="badge badge--stage">
                        {currentStageLabel(events)}
                      </span>
                    </p>
                    <p className="meta">
                      <span className="label-caps">Payout:</span>{' '}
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
                      Track shipment
                    </Link>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
