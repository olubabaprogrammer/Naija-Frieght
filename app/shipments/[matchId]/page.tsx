// Shipment tracking: the route, the load, the payment and the timeline of a booked match.

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { DriverCard } from '@/app/components/driver-card'
import { FormMessage } from '@/app/components/form-message'
import { ContactLine } from '@/app/marketplace/contact-line'
import { StoredPriceBreakdown } from '@/app/components/price-quote'
import { RouteMapClient } from '@/app/components/route-map-client'
import { ShipmentTimeline } from '@/app/components/shipment-timeline'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { payoutLabel } from '@/lib/payments/payout'
import {
  getShipmentEvents,
  getShipmentMatch,
  getShipmentPayment,
  getShipmentViewerRole,
} from '@/lib/queries/shipments'
import { getTripDriver } from '@/lib/queries/drivers'
import { getCounterpartyContact } from '@/lib/queries/marketplace'
import {
  buildTimeline,
  canAdvance,
  canConfirmDelivery,
  canReportProblem,
  currentStage,
  currentStageLabel,
  nextStage,
  STAGE_BUTTON_LABELS,
  type ActorRole,
  type PaymentState,
} from '@/lib/shipments/stages'
import { AdvanceStageButton } from './advance-stage-button'
import { ConfirmDeliveryButton } from './confirm-delivery-button'
import { ReportProblemForm } from './report-problem-form'
import { ShipmentLiveUpdates } from './shipment-live-updates'

export const dynamic = 'force-dynamic'

export default async function ShipmentPage({
  params,
}: {
  params: Promise<{ matchId: string }>
}) {
  const { matchId } = await params
  await requireProfile()

  const roleResult = await getShipmentViewerRole(matchId)

  // Only the farmer of the load and the owner of the truck may look at a
  // shipment.
  if (!roleResult.data) {
    redirect('/dashboard')
  }

  const role = roleResult.data as ActorRole

  const [matchResult, paymentResult, eventsResult] = await Promise.all([
    getShipmentMatch(matchId),
    getShipmentPayment(matchId),
    getShipmentEvents(matchId),
  ])

  const match = matchResult.data
  const payment = paymentResult.data
  const events = eventsResult.data

  const driverResult = match
    ? await getTripDriver(match.trip_id)
    : { data: null, error: null }

  const contactResult = await getCounterpartyContact(matchId)

  const errors = [
    roleResult.error,
    matchResult.error,
    paymentResult.error,
    eventsResult.error,
    driverResult.error,
    contactResult.error,
  ].filter((error): error is string => Boolean(error))

  if (!match) {
    return (
      <main className="page">
        <header className="page-header">
          <h1>Shipment not found</h1>
          <Link href="/dashboard">Back to my dashboard</Link>
        </header>

        <FormMessage kind="error">
          {errors.length > 0
            ? errors.join(' ')
            : 'This shipment was not found, or it does not belong to you.'}
        </FormMessage>
      </main>
    )
  }

  const paymentState: PaymentState = {
    status: payment?.status ?? 'pending',
    payout_status: payment?.payout_status ?? 'held',
  }

  const stage = currentStage(events)
  const next = nextStage(stage)

  const advancePermission = canAdvance(role, stage, paymentState)
  const confirmPermission = canConfirmDelivery(role, stage, paymentState)
  const reportPermission = canReportProblem(role, stage, paymentState)

  const timeline = buildTimeline({
    requestedAt: match.created_at,
    acceptedAt: match.accepted_at,
    paidAt: payment?.paid_at ?? null,
    events,
  })

  const amount = match.agreed_price ?? match.offered_price ?? null
  const backHref = role === 'farmer' ? '/farmer' : '/truck-owner'

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>Shipment: {match.load_origin} to {match.load_destination}</h1>
          <p className="subtitle">
            {match.load_type_name || 'Load'} ·{' '}
            {formatNumber(match.weight_kg)} kg · {match.status}
          </p>
        </div>

        <Link href={backHref}>Back to my dashboard</Link>
      </header>

      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <ShipmentLiveUpdates matchId={match.id} />

      {role === 'farmer' && driverResult.data ? (
        <section className="section">
          <h2>Your driver</h2>
          <DriverCard driver={driverResult.data} />
        </section>
      ) : null}

      {role === 'truck_owner' && contactResult.data ? (
        <section className="section">
          <h2>The farmer</h2>
          <ContactLine contact={contactResult.data} roleLabel="Farmer" />
        </section>
      ) : null}

      <section className="section">
        <h2>The load</h2>

        <div className="grid-2">
          <div>
            <p className="meta">
              <strong>Load type:</strong> {match.load_type_name || match.load_type_id}
            </p>
            <p className="meta">
              <strong>Weight:</strong> {formatNumber(match.weight_kg)} kg
            </p>
            <p className="meta">
              <strong>From:</strong> {match.load_origin}
            </p>
            <p className="meta">
              <strong>To:</strong> {match.load_destination}
            </p>
            {match.deadline ? (
              <p className="meta">
                <strong>Deadline:</strong> {formatDateTime(match.deadline)}
              </p>
            ) : null}
            {match.description ? (
              <p className="meta">
                <strong>Description:</strong> {match.description}
              </p>
            ) : null}
          </div>

          <div>
            <p className="meta">
              <strong>Price:</strong>{' '}
              {amount ? formatNaira(amount) : 'No price agreed yet'}
            </p>
            {match.price_breakdown ? (
              <StoredPriceBreakdown breakdown={match.price_breakdown} />
            ) : null}
            <p className="meta">
              <strong>Payment:</strong>{' '}
              <span className={`badge badge--${paymentState.payout_status}`}>
                {payoutLabel(paymentState)}
              </span>
            </p>
            {payment ? (
              <p className="meta">
                <strong>Reference:</strong> {payment.reference}
              </p>
            ) : null}
            {payment?.paid_at ? (
              <p className="meta">
                <strong>Paid:</strong> {formatDateTime(payment.paid_at)}
              </p>
            ) : null}
            {payment?.released_at ? (
              <p className="meta">
                <strong>Payout approved:</strong> {formatDateTime(payment.released_at)}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="section">
        <h2>The route</h2>

        <ul className="route-list">
          <li className="route-stop route-stop--start">
            <span className="route-name">{match.trip_origin}</span>
            <span className="meta">Pick-up</span>
          </li>

          {match.trip_via_states.map((state) => (
            <li className="route-stop" key={state}>
              <span className="route-name">{state}</span>
              <span className="meta">Passing through</span>
            </li>
          ))}

          <li className="route-stop route-stop--end">
            <span className="route-name">{match.trip_destination}</span>
            <span className="meta">Drop-off</span>
          </li>
        </ul>

        <p className="meta">
          The truck departs {formatDateTime(match.trip_departs_at)}.
        </p>
      </section>

      <section className="section">
        <h2>The route on the map</h2>

        <RouteMapClient
          origin={match.trip_origin}
          viaStates={match.trip_via_states}
          destination={match.trip_destination}
          stage={stage}
        />
      </section>

      <section className="section">
        <h2>Timeline</h2>

        <ShipmentTimeline entries={timeline} />
      </section>

      <section className="section">
        <h2>What you can do</h2>

        {paymentState.payout_status === 'disputed' ? (
          <FormMessage kind="error">
            Under review: the farmer reported a problem on this shipment, so the
            payment is disputed and the shipment is on hold.
          </FormMessage>
        ) : null}

        {stage === 'arrived' &&
        payment?.status === 'paid' &&
        payment.payout_status === 'held' &&
        payment.auto_approve_at ? (
          <FormMessage kind="info">
            {role === 'farmer'
              ? `Please confirm the delivery or report a problem before ${formatDateTime(payment.auto_approve_at)}. If you do neither, the delivery is confirmed and the payout to the truck owner is approved automatically.`
              : `If the farmer does not confirm the delivery or report a problem before ${formatDateTime(payment.auto_approve_at)}, your payout is approved automatically.`}
          </FormMessage>
        ) : null}

        {paymentState.payout_status === 'released' ? (
          <FormMessage kind="success">
            The payout to the truck owner is approved. We send the money
            separately, so it can take a while to arrive.
          </FormMessage>
        ) : null}

        {paymentState.payout_status === 'refunded' ? (
          <FormMessage kind="success">
            {paymentState.status === 'failed'
              ? 'The payment was refunded to the farmer.'
              : 'The refund to the farmer is approved. We send the money separately, so it can take a while to arrive.'}
          </FormMessage>
        ) : null}

        {role === 'truck_owner' ? (
          <div className="shipment-actions">
            {next && advancePermission.allowed ? (
              <AdvanceStageButton
                matchId={match.id}
                stage={next}
                label={STAGE_BUTTON_LABELS[next]}
              />
            ) : (
              <div>
                <button className="button" type="button" disabled>
                  {next
                    ? STAGE_BUTTON_LABELS[next]
                    : 'Nothing left to mark'}
                </button>
                <p className="meta">
                  {advancePermission.reason ??
                    'There is no next stage for this shipment.'}
                </p>
              </div>
            )}
          </div>
        ) : null}

        {role === 'farmer' ? (
          <div className="shipment-actions">
            {confirmPermission.allowed ? (
              <ConfirmDeliveryButton
                matchId={match.id}
                amount={amount}
              />
            ) : (
              <div>
                <button className="button" type="button" disabled>
                  Confirm delivery and approve payout
                </button>
                <p className="meta">
                  {confirmPermission.reason ??
                    'The delivery cannot be confirmed yet.'}
                </p>
              </div>
            )}

            {reportPermission.allowed ? (
              <ReportProblemForm matchId={match.id} />
            ) : (
              <p className="meta">
                {reportPermission.reason ??
                  'A problem cannot be reported on this shipment.'}
              </p>
            )}
          </div>
        ) : null}
      </section>

      <p className="meta">The current stage is {currentStageLabel(events)}.</p>
    </main>
  )
}
