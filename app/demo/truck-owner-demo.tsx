// The truck owner side of the demo: one sample trip and the loads around it,
// with the ones that fit and the reason for every one that does not.

'use client'

import { useMemo, useState } from 'react'
import { DriverCard } from '@/app/components/driver-card'
import { FillMeter } from '@/app/components/fill-meter'
import { PriceQuote } from '@/app/components/price-quote'
import { buildDemoData } from '@/lib/demo/sample-data'
import { explainTrip, findMatches } from '@/lib/matching/engine'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { quoteForLoad } from '@/lib/pricing/quote'
import type { DemoHandoff, DemoHandoffStatus } from './handoff'
import { JourneySimulator } from './journey-simulator'

export function TruckOwnerDemo({
  now,
  handoff,
  onRespond,
}: {
  now: Date
  handoff: DemoHandoff | null
  onRespond: (status: DemoHandoffStatus) => void
}) {
  const data = useMemo(() => buildDemoData(now), [now])

  const results = useMemo(
    () =>
      data.ownerLoads.map((load) => {
        const { matches, rejected } = findMatches(
          load,
          [data.ownerTrip],
          data.compatibility,
        )

        const checks = explainTrip(load, data.ownerTrip, data.compatibility)

        // The share of the full-truck price every load that fits would pay.
        const quote = quoteForLoad(load, data.ownerTrip)

        return { load, matches, rejected, checks, quote }
      }),
    [data],
  )

  const fitting = results.filter((result) => result.matches.length > 0)
  const notFitting = results.filter((result) => result.matches.length === 0)

  // The request the farmer sent from the other side of the demo, when it was
  // sent to this truck owner's trip.
  const incomingRequest =
    handoff && handoff.tripId === data.ownerTrip.id ? handoff : null

  const incomingQuote = incomingRequest
    ? quoteForLoad(incomingRequest.load, data.ownerTrip)
    : null

  const acceptedLoad =
    incomingRequest && incomingRequest.status === 'accepted'
      ? incomingRequest.load
      : null

  const journeyLoad = acceptedLoad ?? fitting[0]?.load ?? null

  const [runId, setRunId] = useState(0)

  return (
    <div className="demo-paths label-caps-scope">
      <header className="demo-dashboard-head">
        <p className="demo-dashboard-head__eyebrow">Truck owner dashboard</p>
        <p className="demo-dashboard-head__greeting">Welcome back,</p>
        <p className="demo-dashboard-head__name">{data.ownerDriver.name}</p>
        <p className="demo-dashboard-head__subtitle">
          Manage your fleet, post trips and keep the shipments moving.
        </p>
      </header>
      <section className="section">
        <h2 className="label-caps">Your driver dashboard</h2>
        <p className="meta">
          This is the card farmers see before they book your truck. Keep your
          photo, phone number and description up to date so they know who is
          driving and how to reach you.
        </p>

        <DriverCard driver={data.ownerDriver} title="Driver profile" />

        <ul className="profile-stats">
          <li className="profile-stat">
            <span className="profile-stat__value">
              {data.ownerDriver.rating.toFixed(1)} ★
            </span>
            <span className="profile-stat__label label-caps">Rating</span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {formatNumber(data.ownerDriver.trips_completed)}
            </span>
            <span className="profile-stat__label label-caps">Trips completed</span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {data.ownerDriver.years_experience}
            </span>
            <span className="profile-stat__label label-caps">Years on the road</span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {data.ownerDriver.home_base}
            </span>
            <span className="profile-stat__label label-caps">Home base</span>
          </li>
        </ul>

        <p className="meta">
          <span className="badge badge--accepted">Verified driver</span> Truck{' '}
          {data.ownerDriver.truck_plate}
        </p>
      </section>

      {incomingRequest ? (
        <section className="section">
          <h2 className="label-caps">Request from a farmer</h2>
          <p className="meta">
            A farmer asked your truck to carry this load. This is the request
            sent from the farmer side of the demo.
          </p>

          <div className="demo-note">
            <strong>
              {incomingRequest.load.load_type_id.replace(/_/g, ' ')} ·{' '}
              {formatNumber(incomingRequest.load.weight_kg)} kg
            </strong>
            <p className="meta">
              {incomingRequest.load.origin} to{' '}
              {incomingRequest.load.destination}
            </p>
          </div>

          {incomingQuote ? (
            <PriceQuote quote={incomingQuote.quote} title="The farmer's share" />
          ) : null}

          <div className="demo-form-actions">
            {incomingRequest.status === 'requested' ? (
              <>
                <button
                  className="button button--small"
                  type="button"
                  onClick={() => onRespond('accepted')}
                >
                  Accept request
                </button>
                <button
                  className="button button--secondary button--small"
                  type="button"
                  onClick={() => onRespond('declined')}
                >
                  Decline
                </button>
              </>
            ) : incomingRequest.status === 'accepted' ? (
              <span className="badge badge--accepted">
                Accepted - the farmer can now pay and track the shipment
              </span>
            ) : (
              <span className="badge badge--declined">Request declined</span>
            )}
          </div>
        </section>
      ) : null}

      <section className="section">
        <h2 className="label-caps">Your trip</h2>
        <p className="meta">
          This is one of the sample trips. The engine checks every load around
          it against the space, the route and the deadline.
        </p>

        <div className="grid-2">
          <div>
            <p className="meta">
              <strong className="label-caps">Route:</strong> {data.ownerTrip.origin} to{' '}
              {data.ownerTrip.destination}
            </p>
            <p className="meta">
              <strong className="label-caps">Departs:</strong>{' '}
              {formatDateTime(data.ownerTrip.departs_at)}
            </p>
          </div>

          <div>
            <p className="meta">
              <strong className="label-caps">Space left:</strong>{' '}
              {formatNumber(data.ownerTrip.remaining_capacity_kg)} kg
            </p>
            <p className="meta">
              <strong className="label-caps">Carries:</strong>{' '}
              {data.ownerTrip.truck_load_type_ids
                .map((loadType) => loadType.replace(/_/g, ' '))
                .join(', ')}
            </p>
            {data.ownerTrip.full_truck_price ? (
              <p className="meta">
                <strong className="label-caps">Full-truck price:</strong>{' '}
                {formatNaira(data.ownerTrip.full_truck_price)}
              </p>
            ) : null}
          </div>
        </div>

        <FillMeter
          bookedKg={
            (data.ownerTrip.truck_capacity_kg ?? 0) -
            data.ownerTrip.remaining_capacity_kg
          }
          capacityKg={data.ownerTrip.truck_capacity_kg ?? 0}
        />

        {data.ownerCoLoads.length > 0 ? (
          <div className="demo-note">
            <p className="meta">
              {data.ownerCoLoads.length}{' '}
              {data.ownerCoLoads.length === 1 ? 'load' : 'loads'} already share
              this trip:
            </p>

            <ul className="list">
              {data.ownerCoLoads.map((coLoad) => (
                <li className="card-row" key={coLoad.id}>
                  <div>
                    <strong>
                      {coLoad.load_type_id.replace(/_/g, ' ')} ·{' '}
                      {formatNumber(coLoad.weight_kg)} kg
                    </strong>
                    <p className="meta">
                      {coLoad.origin} to {coLoad.destination} · pays{' '}
                      {formatNaira(coLoad.price)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="section">
        <h2 className="label-caps">Loads that fit</h2>

        {fitting.length === 0 ? (
          <p className="meta">None of the loads fit this trip.</p>
        ) : null}

        <ol className="demo-matches">
          {fitting.map((result) => (
            <li className="demo-match" key={result.load.id}>
              <p className="demo-match__rank label-caps">
                {result.load.load_type_id.replace(/_/g, ' ')}
              </p>
              <p className="demo-match__route">
                {result.load.origin} to {result.load.destination} ·{' '}
                {formatNumber(result.load.weight_kg)} kg
              </p>
              <p className="demo-match__why">{result.matches[0].why}</p>
              <p className="meta">
                This load uses {Math.round(result.matches[0].fill_ratio * 100)}%
                of the space left
              </p>

              {result.quote ? (
                <PriceQuote
                  quote={result.quote.quote}
                  title="What the farmer pays"
                />
              ) : null}
            </li>
          ))}
        </ol>
      </section>

      <section className="section">
        <h2 className="label-caps">Loads that do not fit</h2>

        {notFitting.length === 0 ? (
          <p className="meta">Every load fits this trip.</p>
        ) : null}

        <ul className="demo-rejects">
          {notFitting.map((result) => (
            <li className="demo-reject" key={result.load.id}>
              <p className="demo-match__route">
                {result.load.load_type_id.replace(/_/g, ' ')} ·{' '}
                {result.load.origin} to {result.load.destination} ·{' '}
                {formatNumber(result.load.weight_kg)} kg
              </p>

              <ul className="demo-checks">
                {result.checks
                  .filter((check) => !check.passed)
                  .map((check) => (
                    <li className="demo-check demo-check--fail" key={check.key}>
                      <span className="demo-check__mark" aria-hidden="true">
                        ✗
                      </span>
                      <span className="demo-check__body">
                        <span className="demo-check__label label-caps">{check.label}</span>
                        <span className="demo-check__detail">{check.detail}</span>
                      </span>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      {journeyLoad ? (
        <section className="section">
          <h2 className="label-caps">Simulate the rest of the journey</h2>
          <p className="meta">
            {acceptedLoad
              ? 'The journey you accepted from the farmer, one step at a time.'
              : 'The request, the acceptance, the payment and every stage of the trip, one step at a time.'}
          </p>

          <JourneySimulator
            key={`${runId}-${journeyLoad.id}`}
            load={journeyLoad}
            trip={data.ownerTrip}
            perspective="truck_owner"
            startAt={new Date(now.getTime() + 60 * 60 * 1000).toISOString()}
          />
        </section>
      ) : null}

      <div className="demo-role-actions">
        <button
          className="button button--secondary button--small"
          type="button"
          onClick={() => setRunId((value) => value + 1)}
        >
          Start the journey again
        </button>
      </div>
    </div>
  )
}
