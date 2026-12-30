// One shipment in the admin area: both parties, the payment, the timeline and the resolution of a dispute.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { StoredPriceBreakdown } from '@/app/components/price-quote'
import { RouteMapClient } from '@/app/components/route-map-client'
import { ShipmentTimeline } from '@/app/components/shipment-timeline'
import { requireAdmin } from '@/lib/admin/access'
import { formatDateTime, formatKobo, formatNaira, formatNumber } from '@/lib/format'
import { payoutLabel } from '@/lib/payments/payout'
import {
  getAdminActionsForMatch,
  getAdminShipment,
} from '@/lib/queries/admin'
import { buildTimeline } from '@/lib/shipments/stages'
import { ResolveDisputeForm } from './resolve-dispute-form'

export const dynamic = 'force-dynamic'

export default async function AdminShipmentPage({
  params,
}: {
  params: Promise<{ matchId: string }>
}) {
  await requireAdmin()

  const { matchId } = await params

  const [shipmentResult, actionsResult] = await Promise.all([
    getAdminShipment(matchId),
    getAdminActionsForMatch(matchId),
  ])

  const shipment = shipmentResult.data
  const actions = actionsResult.data

  const errors = [shipmentResult.error, actionsResult.error].filter(
    (error): error is string => Boolean(error),
  )

  if (!shipment) {
    return (
      <section className="section">
        <h2>Shipment not found</h2>

        {errors.length > 0 ? (
          <FormMessage kind="error">{errors.join(' ')}</FormMessage>
        ) : (
          <p className="empty">This shipment was not found.</p>
        )}

        <p>
          <Link href="/admin/shipments">Back to the shipments</Link>
        </p>
      </section>
    )
  }

  const timeline = buildTimeline({
    requestedAt: shipment.created_at,
    acceptedAt: shipment.accepted_at,
    paidAt: shipment.payment?.paid_at ?? null,
    events: shipment.events,
  })

  const disputed = shipment.payment?.payout_status === 'disputed'

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <h2>
          {shipment.load_type || 'Load'}: {shipment.load_origin} to{' '}
          {shipment.load_destination}
        </h2>

        <p className="subtitle">
          {formatNumber(shipment.weight_kg)} kg · {shipment.status} ·{' '}
          {shipment.stage_label}
        </p>

        <div className="admin-detail-grid">
          <div>
            <p className="meta">
              <strong>Farmer:</strong> {shipment.farmer_name}
            </p>
            <p className="meta">
              <strong>Phone:</strong> {shipment.farmer_phone ?? 'not given'}
            </p>
          </div>

          <div>
            <p className="meta">
              <strong>Truck owner:</strong> {shipment.owner_name}
            </p>
            <p className="meta">
              <strong>Phone:</strong> {shipment.owner_phone ?? 'not given'}
            </p>
            <p className="meta">
              <strong>Truck:</strong> {shipment.plate_number || 'not given'}
            </p>
          </div>

          <div>
            <p className="meta">
              <strong>Route:</strong> {shipment.trip_origin} to{' '}
              {shipment.trip_destination}
            </p>
            <p className="meta">
              <strong>Price:</strong>{' '}
              {shipment.price ? formatNaira(shipment.price) : 'not agreed'}
            </p>
            {shipment.price_breakdown ? (
              <StoredPriceBreakdown breakdown={shipment.price_breakdown} />
            ) : null}
          </div>

          <div>
            <p className="meta">
              <strong>Payment:</strong>{' '}
              {shipment.payment ? (
                <span className={`badge badge--${shipment.payment.payout_status}`}>
                  {payoutLabel(shipment.payment)}
                </span>
              ) : (
                'no payment yet'
              )}
            </p>
            {shipment.payment ? (
              <>
                <p className="meta">
                  <strong>Amount:</strong>{' '}
                  {formatKobo(shipment.payment.amount_kobo)}
                </p>
                <p className="meta">
                  <strong>Reference:</strong> {shipment.payment.reference}
                </p>
                <p className="meta">
                  <strong>Status:</strong> {shipment.payment.status}
                </p>
                {shipment.payment.paid_at ? (
                  <p className="meta">
                    <strong>Paid:</strong>{' '}
                    {formatDateTime(shipment.payment.paid_at)}
                  </p>
                ) : null}
                {shipment.payment.released_at ? (
                  <p className="meta">
                    <strong>Payout approved:</strong>{' '}
                    {formatDateTime(shipment.payment.released_at)}
                  </p>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </section>

      <section className="section">
        <h2>The route on the map</h2>

        <RouteMapClient
          origin={shipment.trip_origin}
          viaStates={shipment.trip_via_states}
          destination={shipment.trip_destination}
          stage={shipment.stage}
        />
      </section>

      <section className="section">
        <h2>Timeline</h2>

        <ShipmentTimeline entries={timeline} />
      </section>

      {disputed ? (
        <section className="section">
          <h2>Resolve the dispute</h2>

          <FormMessage kind="error">
            The farmer reported a problem on this shipment, so the payment is
            disputed and the money is on hold.
          </FormMessage>

          {shipment.dispute_note ? (
            <div className="details">
              <p className="meta">
                <strong>What the farmer wrote:</strong> {shipment.dispute_note}
              </p>
            </div>
          ) : null}

          <ResolveDisputeForm matchId={shipment.id} />
        </section>
      ) : null}

      {shipment.payment?.payout_status === 'released' ? (
        <section className="section">
          <h2>The result</h2>

          <FormMessage kind="success">
            {actions.length > 0
              ? 'The dispute was resolved: the payout to the truck owner was approved'
              : 'The farmer confirmed the delivery, so the payout to the truck owner was approved'}
            {shipment.payment.released_at
              ? ` on ${formatDateTime(shipment.payment.released_at)}`
              : ''}
            . The app does not send the money: pay the truck owner yourself.
          </FormMessage>
        </section>
      ) : null}

      {shipment.payment?.payout_status === 'refunded' ? (
        <section className="section">
          <h2>The result</h2>

          <FormMessage kind="success">
            {shipment.payment.status === 'failed'
              ? 'Paystack confirmed the refund to the farmer.'
              : `The refund to the farmer was approved. The app does not send the money: refund ${shipment.payment.reference} in Paystack.`}
          </FormMessage>
        </section>
      ) : null}

      <section className="section">
        <h2>What the admins did</h2>

        {actions.length === 0 ? (
          <p className="empty">No admin has touched this shipment yet.</p>
        ) : (
          <ul className="list">
            {actions.map((action) => (
              <li className="card-row" key={action.id}>
                <div>
                  <strong>{action.action.replace(/_/g, ' ')}</strong>
                  <p className="meta">
                    {action.admin_name} · {formatDateTime(action.created_at)}
                  </p>
                  <p className="meta">{action.note}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p>
        <Link href="/admin/shipments">Back to the shipments</Link>
      </p>
    </>
  )
}
