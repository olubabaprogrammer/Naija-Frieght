// The truck owner's requests: all requests on their trips with status badges, load details, quotes and accept or decline.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { CancelMatchButton } from '@/app/marketplace/cancel-match-button'
import { ContactLine } from '@/app/marketplace/contact-line'
import { PriceQuote } from '@/app/components/price-quote'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getCounterpartyContact, type CounterpartyContact } from '@/lib/queries/marketplace'
import { getOwnerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'
import { getOwnerTrips } from '@/lib/queries/trucks'
import { quoteForLoad } from '@/lib/pricing/quote'
import {
  currentStageLabel,
  type ShipmentEvent,
} from '@/lib/shipments/stages'
import { RequestActions } from '../request-actions'

export const dynamic = 'force-dynamic'

export default async function TruckOwnerRequestsPage() {
  const { profile } = await requireProfile('truck_owner')

  const [loadTypesResult, tripsResult] = await Promise.all([
    getLoadTypes(),
    getOwnerTrips(profile.id),
  ])

  const requestsResult = await getOwnerRequests(
    tripsResult.data.map((trip) => trip.id),
  )
  const requests = requestsResult.data

  const [paymentsResult, eventsResult] = await Promise.all([
    getPaymentsForMatches(requests.map((request) => request.id)),
    getShipmentEventsForMatches(requests.map((request) => request.id)),
  ])

  const paymentByMatch = new Map(
    paymentsResult.data.map((payment) => [payment.match_id, payment]),
  )

  const contactEntries = await Promise.all(
    requests
      .filter((request) => request.status === 'accepted')
      .map(async (request) => {
        const result = await getCounterpartyContact(request.id)

        return [request.id, result.data, result.error] as const
      }),
  )

  const contactByMatch = new Map<string, CounterpartyContact>()

  for (const [matchId, contact] of contactEntries) {
    if (contact) contactByMatch.set(matchId, contact)
  }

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

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const errors = [
    loadTypesResult.error,
    tripsResult.error,
    requestsResult.error,
    paymentsResult.error,
    eventsResult.error,
    ...contactEntries.map((entry) => entry[2]),
  ].filter((value): value is string => Boolean(value))

  return (
    <>
      {errors.length > 0 ? (
        <FormMessage kind="error">{errors.join(' ')}</FormMessage>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Requests</h2>
            <p className="meta">
              {requests.length}{' '}
              {requests.length === 1 ? 'request' : 'requests'} on your trips
            </p>
          </div>

          <Link className="button button--secondary" href="/truck-owner/trips">
            View my trips
          </Link>
        </div>

        {requests.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              No request yet. When a farmer asks one of your trips to carry a
              load, the request appears here.
            </p>
            <Link className="button" href="/truck-owner/trips">
              Go to my trips
            </Link>
          </div>
        ) : (
          <ul className="list">
            {requests.map((request) => {
              const payment = paymentByMatch.get(request.id)
              const isPaid = payment?.status === 'paid'
              const isAccepted = request.status === 'accepted'
              const amount = request.agreed_price ?? request.offered_price
              const isOffer = request.initiated_by === 'truck_owner'
              const contact = contactByMatch.get(request.id)

              // A trip with a full-truck price has a system quote: the price
              // is worked out from the weight of the load and the part of the
              // route it travels.
              const quote = quoteForLoad(
                {
                  weight_kg: request.weight_kg,
                  origin: request.load_origin,
                  destination: request.load_destination,
                },
                {
                  origin: request.trip_origin,
                  destination: request.trip_destination,
                  via_states: request.trip_via_states,
                  full_truck_price: request.trip_full_truck_price,
                  truck_capacity_kg: request.trip_truck_capacity_kg,
                },
              )

              return (
                <li className="card-row" key={request.id}>
                  <div>
                    <strong>
                      {loadTypeNames.get(request.load_type_id) ??
                        request.load_type_id}
                      : {request.load_origin} to {request.load_destination}
                    </strong>
                    <p className="meta">
                      {formatNumber(request.weight_kg)} kg · trip{' '}
                      {request.trip_origin} to {request.trip_destination}
                      {request.trip_via_states.length > 0
                        ? ` (via ${request.trip_via_states.join(', ')})`
                        : ''}{' '}
                      · departs {formatDateTime(request.trip_departs_at)}
                    </p>

                    {isAccepted ? (
                      <p className="meta">
                        Agreed price{' '}
                        {amount ? formatNaira(amount) : 'not agreed yet'}
                      </p>
                    ) : quote ? (
                      <PriceQuote quote={quote.quote} title="System quote" />
                    ) : amount ? (
                      <p className="meta">Offered price {formatNaira(amount)}</p>
                    ) : (
                      <p className="meta">No price offered</p>
                    )}

                    <p className="meta">
                      <span className={`badge badge--${request.status}`}>
                        {request.status}
                      </span>
                    </p>

                    <p className="meta">
                      {isOffer
                        ? 'You offered this trip to the farmer.'
                        : 'The farmer asked your truck to carry this load.'}
                    </p>

                    {isAccepted ? (
                      <p className="meta">
                        <span
                          className={`badge badge--${isPaid ? 'paid' : 'pending'}`}
                        >
                          {isPaid
                            ? 'Payment secured - you can proceed'
                            : 'Waiting for payment'}
                        </span>
                      </p>
                    ) : null}

                    {isPaid ? (
                      <p className="meta">
                        <span className="badge badge--stage">
                          {currentStageLabel(eventsByMatch.get(request.id) ?? [])}
                        </span>
                      </p>
                    ) : null}

                    {isAccepted && contact ? (
                      <ContactLine contact={contact} roleLabel="Farmer" />
                    ) : null}
                  </div>

                  <div className="row-actions">
                    {request.status === 'pending' && !isOffer ? (
                      <RequestActions
                        matchId={request.id}
                        quote={quote ? quote.quote : null}
                      />
                    ) : null}

                    {request.status === 'pending' && isOffer ? (
                      <CancelMatchButton
                        matchId={request.id}
                        label="Cancel offer"
                      />
                    ) : null}

                    {isPaid ? (
                      <Link
                        className="button button--small"
                        href={`/shipments/${request.id}`}
                      >
                        Track shipment
                      </Link>
                    ) : null}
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
