// The farmer's requests: the offers from drivers and the requests sent to
// truck owners, with their status, quote, contact, payment and buttons.

import Link from 'next/link'
import { CancelMatchButton } from '@/app/marketplace/cancel-match-button'
import { ContactLine } from '@/app/marketplace/contact-line'
import { FitBadges } from '@/app/marketplace/fit-badges'
import { OfferActions } from '@/app/marketplace/offer-actions'
import { PriceQuote } from '@/app/components/price-quote'
import { requireProfile } from '@/lib/dashboard'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { buildFit } from '@/lib/marketplace/fit'
import { getLoadTypes } from '@/lib/queries/load-types'
import { getCounterpartyContact } from '@/lib/queries/marketplace'
import {
  getFarmerRequests,
  getCompatibility,
  getOpenTrips,
} from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { quoteForLoad } from '@/lib/pricing/quote'
import type { CounterpartyContact } from '@/lib/queries/marketplace'
import { PayNowButton } from '../pay-now-button'

export const dynamic = 'force-dynamic'

export default async function FarmerRequestsPage() {
  const { profile } = await requireProfile('farmer')

  const [
    loadTypesResult,
    requestsResult,
    openTripsResult,
    compatibilityResult,
  ] = await Promise.all([
    getLoadTypes(),
    getFarmerRequests(profile.id),
    getOpenTrips(),
    getCompatibility(),
  ])

  const requests = requestsResult.data

  const paymentsResult = await getPaymentsForMatches(
    requests.map((request) => request.id),
  )

  const paymentByMatch = new Map(
    paymentsResult.data.map((payment) => [payment.match_id, payment]),
  )

  const loadTypeNames = new Map(
    loadTypesResult.data.map((loadType) => [loadType.id, loadType.name]),
  )

  const openTripById = new Map(
    openTripsResult.data.map((trip) => [trip.id, trip]),
  )

  // The other party's contact is only returned by the database for an accepted
  // match, so this is empty for a pending request.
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

  const incomingOffers = requests.filter(
    (request) => request.initiated_by === 'truck_owner',
  )
  const sentRequests = requests.filter(
    (request) => request.initiated_by !== 'truck_owner',
  )

  const errors = [
    loadTypesResult.error,
    requestsResult.error,
    openTripsResult.error,
    compatibilityResult.error,
    paymentsResult.error,
    ...contactEntries.map((entry) => entry[2]),
  ].filter((error): error is string => Boolean(error))

  return (
    <>
      {errors.length > 0 ? (
        <div className="alert alert--error">{errors.join(' ')}</div>
      ) : null}

      {incomingOffers.length > 0 ? (
        <section className="section">
          <div className="dashboard-section-head">
            <div>
              <h2>Offers from drivers</h2>
              <p className="meta">
                {incomingOffers.length}{' '}
                {incomingOffers.length === 1 ? 'offer' : 'offers'} for your
                loads
              </p>
            </div>
          </div>

          <ul className="list">
            {incomingOffers.map((request) => {
              const payment = paymentByMatch.get(request.id)
              const isPaid = payment?.status === 'paid'
              const isAccepted = request.status === 'accepted'
              const amount = request.agreed_price ?? request.offered_price
              const contact = contactByMatch.get(request.id)
              const openTrip = openTripById.get(request.trip_id)

              const fit = openTrip
                ? buildFit(
                    {
                      id: request.load_id,
                      load_type_id: request.load_type_id,
                      weight_kg: request.weight_kg,
                      origin: request.load_origin,
                      destination: request.load_destination,
                      deadline: request.load_deadline,
                    },
                    openTrip,
                    compatibilityResult.data,
                  )
                : null

              return (
                <li className="card-row" key={request.id}>
                  <div>
                    <strong>
                      {loadTypeNames.get(request.load_type_id) ??
                        request.load_type_id}
                      : {request.load_origin} to {request.load_destination}
                    </strong>
                    <p className="meta">
                      {formatNumber(request.weight_kg)} kg · driver&apos;s trip{' '}
                      {request.trip_origin} to {request.trip_destination}
                      {request.trip_via_states.length > 0
                        ? ` (via ${request.trip_via_states.join(', ')})`
                        : ''}{' '}
                      · departs {formatDateTime(request.trip_departs_at)}
                    </p>

                    {fit ? <FitBadges fit={fit} showReasons={false} /> : null}

                    <p className="meta">
                      {isAccepted
                        ? `Agreed price ${amount ? formatNaira(amount) : 'not agreed yet'}`
                        : amount
                          ? `Offered price ${formatNaira(amount)}`
                          : 'No price offered'}
                    </p>

                    <p className="meta">
                      <span className={`badge badge--${request.status}`}>
                        {request.status}
                      </span>
                    </p>

                    {isPaid ? (
                      <p className="meta">
                        <span className="badge badge--paid">
                          Paid - held until delivery
                        </span>
                      </p>
                    ) : null}

                    {isAccepted && contact ? (
                      <ContactLine contact={contact} roleLabel="Driver" />
                    ) : null}
                  </div>

                  <div className="row-actions">
                    {request.status === 'pending' ? (
                      <OfferActions matchId={request.id} />
                    ) : null}

                    {isAccepted && !isPaid ? (
                      <PayNowButton matchId={request.id} />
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
        </section>
      ) : null}

      <section className="section">
        <div className="dashboard-section-head">
          <div>
            <h2>Requests you sent</h2>
            <p className="meta">
              {sentRequests.length}{' '}
              {sentRequests.length === 1 ? 'request' : 'requests'} sent to truck
              owners
            </p>
          </div>

          <Link className="button button--secondary" href="/farmer/loads">
            View my loads
          </Link>
        </div>

        {sentRequests.length === 0 ? (
          <div className="dashboard-empty">
            <p className="empty">
              You have not asked a truck owner yet. Open an open load and use
              &quot;Find trucks&quot; or the marketplace to send a request.
            </p>
            <Link className="button" href="/farmer/loads">
              Go to my loads
            </Link>
          </div>
        ) : (
          <ul className="list">
            {sentRequests.map((request) => {
              const payment = paymentByMatch.get(request.id)
              const isPaid = payment?.status === 'paid'
              const isAccepted = request.status === 'accepted'
              const amount = request.agreed_price ?? request.offered_price
              const contact = contactByMatch.get(request.id)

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
                      {formatNumber(request.weight_kg)} kg · truck from{' '}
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
                      <p className="meta">Price {formatNaira(amount)}</p>
                    ) : (
                      <p className="meta">No price offered</p>
                    )}

                    <p className="meta">
                      <span className={`badge badge--${request.status}`}>
                        {request.status}
                      </span>
                    </p>

                    {isPaid ? (
                      <p className="meta">
                        <span className="badge badge--paid">
                          Paid - held until delivery
                        </span>
                      </p>
                    ) : null}

                    {isAccepted && contact ? (
                      <ContactLine contact={contact} roleLabel="Driver" />
                    ) : null}
                  </div>

                  <div className="row-actions">
                    {isAccepted && !isPaid ? (
                      <PayNowButton matchId={request.id} />
                    ) : null}

                    {isPaid ? (
                      <Link
                        className="button button--small"
                        href={`/shipments/${request.id}`}
                      >
                        Track shipment
                      </Link>
                    ) : null}

                    {request.status === 'pending' ? (
                      <>
                        <Link
                          className="button button--secondary button--small"
                          href={`/farmer/loads/${request.load_id}`}
                        >
                          Find more trucks
                        </Link>
                        <CancelMatchButton matchId={request.id} />
                      </>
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
