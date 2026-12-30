// The farmer side of the demo: post a load, watch the engine check every
// truck around it and then follow the shipment to the payment.

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { DriverCard } from '@/app/components/driver-card'
import { PriceQuote } from '@/app/components/price-quote'
import { ProfileCard } from '@/app/components/profile-card'
import { NIGERIAN_STATES } from '@/lib/constants'
import { buildDemoData, DEMO_LOAD_TYPES } from '@/lib/demo/sample-data'
import { buildPlan, tripProgress, type DemoPlan } from '@/lib/demo/plan'
import { formatDateTime, formatNaira, formatNumber } from '@/lib/format'
import { WEIGHT_INPUT_PROPS } from '@/lib/forms/number-props'
import type { MatchLoad } from '@/lib/matching/engine'
import { attachQuotes } from '@/lib/pricing/quote'
import type { DemoHandoff } from './handoff'
import { sameLoad } from './handoff'
import { JourneySimulator } from './journey-simulator'

// How long one check stays on the screen before the next one appears.
const CHECK_STEP_MS = 350

const DEMO_STEPS = ['Post load', 'Check trucks', 'Match', 'Journey'] as const

// Does this visitor want the animation to be skipped?
function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false

  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function FarmerDemo({
  now,
  handoff,
  onRequest,
}: {
  now: Date
  handoff: DemoHandoff | null
  onRequest: (load: MatchLoad, tripId: string) => void
}) {
  const data = useMemo(() => buildDemoData(now), [now])

  // The trucks the farmer is checked against: the sample trucks plus the
  // truck the visitor owns in the other side of the demo, so a request can
  // travel across.
  const candidateTrips = useMemo(
    () => [...data.trips, data.ownerTrip],
    [data],
  )

  // When the visitor comes back from the truck owner side, the load they
  // sent is still there, so the request and the answer are not lost.
  const initialLoad = handoff?.load ?? data.load

  const [initialPlan] = useState<DemoPlan | null>(() =>
    handoff ? buildPlan(handoff.load, candidateTrips, data.compatibility) : null,
  )

  const [loadTypeId, setLoadTypeId] = useState(initialLoad.load_type_id)
  const [weight, setWeight] = useState(String(initialLoad.weight_kg))
  const [origin, setOrigin] = useState(initialLoad.origin)
  const [destination, setDestination] = useState(initialLoad.destination)
  const [deadline, setDeadline] = useState(
    (initialLoad.deadline ?? '').slice(0, 10),
  )

  const [submitted, setSubmitted] = useState<MatchLoad | null>(
    handoff?.load ?? null,
  )
  const [plan, setPlan] = useState<DemoPlan | null>(initialPlan)
  const [applied, setApplied] = useState(initialPlan?.actions.length ?? 0)
  const [running, setRunning] = useState(false)
  const [runId, setRunId] = useState(0)
  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    initialPlan?.matches.find((match) => match.trip.id === handoff?.tripId)
      ?.trip.id ??
      initialPlan?.matches[0]?.trip.id ??
      null,
  )
  const [simulationId, setSimulationId] = useState(0)
  const [journeyStarted, setJourneyStarted] = useState(false)
  const journeyRef = useRef<HTMLElement | null>(null)

  // The demonstration moves one check at a time until every trip has been
  // examined.
  useEffect(() => {
    if (!running || !plan) return

    if (applied >= plan.actions.length) {
      setRunning(false)
      return
    }

    const timer = window.setTimeout(() => {
      setApplied((value) => value + 1)
    }, CHECK_STEP_MS)

    return () => window.clearTimeout(timer)
  }, [running, applied, plan])

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const load: MatchLoad = {
      id: 'demo-load',
      load_type_id: loadTypeId,
      weight_kg: Number(weight) || 0,
      origin,
      destination,
      deadline: deadline
        ? new Date(`${deadline}T18:00:00.000Z`).toISOString()
        : null,
    }

    const nextPlan = buildPlan(load, candidateTrips, data.compatibility)
    const reduced = prefersReducedMotion()

    setSubmitted(load)
    setPlan(nextPlan)
    setRunId((value) => value + 1)
    setSelectedTripId(nextPlan.matches[0]?.trip.id ?? null)
    setSimulationId(0)
    setJourneyStarted(false)
    setApplied(reduced ? nextPlan.actions.length : 0)
    setRunning(!reduced)
  }

  function simulateTruck(tripId: string) {
    setSelectedTripId(tripId)
    setSimulationId((value) => value + 1)
    setJourneyStarted(true)
  }

  function fillSample(
    nextLoadTypeId: string,
    nextWeight: number,
    nextOrigin: string,
    nextDestination: string,
  ) {
    setLoadTypeId(nextLoadTypeId)
    setWeight(String(nextWeight))
    setOrigin(nextOrigin)
    setDestination(nextDestination)
  }

  // When a truck is picked, bring the journey into view so the change is seen.
  useEffect(() => {
    if (simulationId === 0) return

    journeyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [simulationId, selectedTripId])

  function skipAnimation() {
    if (!plan) return

    setApplied(plan.actions.length)
    setRunning(false)
  }

  const finished = plan !== null && applied >= plan.actions.length
  const currentStep = journeyStarted ? 3 : finished ? 2 : plan ? 1 : 0
  const selectedMatch =
    plan && selectedTripId
      ? plan.matches.find((match) => match.trip.id === selectedTripId) ?? null
      : null

  // What the truck owner did with the request the farmer sent, when the
  // request was for the load on the screen.
  const ownerRequestStatus =
    handoff &&
    submitted &&
    handoff.tripId === data.ownerTrip.id &&
    sameLoad(handoff.load, submitted)
      ? handoff.status
      : null

  // The share of the full-truck price every truck would charge for the load
  // the visitor typed in.
  const quotedMatches = useMemo(() => {
    if (!plan || !submitted) return []

    return attachQuotes(plan.matches, {
      weight_kg: submitted.weight_kg,
      origin: submitted.origin,
      destination: submitted.destination,
    })
  }, [plan, submitted])

  return (
    <div className="demo-screen">
      <header className="dashboard-shell__header">
        <div className="dashboard-shell__header-main">
          <p className="dashboard-shell__eyebrow demo-eyebrow">
            Welcome back
            <span className="demo-eyebrow__line" aria-hidden="true" />
          </p>
          <h1 className="dashboard-shell__name demo-headline">
            Find a <em className="demo-accent">Truck</em>
          </h1>
          <p className="dashboard-shell__subtitle">
            Post loads, follow the requests and track the shipments.
          </p>
        </div>
        <span className="badge demo-pill">Demo · sample data</span>
      </header>

      <section className="section">
        <h2>Your farmer dashboard</h2>
        <p className="meta">
          This is the profile truck owners see when you ask them to carry a
          load.
        </p>

        <ProfileCard
          person={data.farmerProfile}
          title="Farmer profile"
          subtitle={`${data.farmerProfile.farm_name} · ${data.farmerProfile.home_base}`}
          fallbackName="Farmer"
        />

        <ul className="profile-stats">
          <li className="profile-stat">
            <span className="profile-stat__value">
              {formatNumber(data.farmerProfile.loads_posted)}
            </span>
            <span className="profile-stat__label label-caps">Loads posted</span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {formatNumber(data.farmerProfile.deliveries_completed)}
            </span>
            <span className="profile-stat__label label-caps">
              Deliveries completed
            </span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {data.farmerProfile.member_since}
            </span>
            <span className="profile-stat__label label-caps">Member since</span>
          </li>
          <li className="profile-stat">
            <span className="profile-stat__value">
              {data.farmerProfile.home_base}
            </span>
            <span className="profile-stat__label label-caps">Home base</span>
          </li>
        </ul>

        <p className="meta">
          <span className="badge badge--accepted">Verified farmer</span>{' '}
          {data.farmerProfile.farm_name}
        </p>
      </section>

      <section className="section demo-load">
        <h2>Your load</h2>
        <p className="meta">
          The form is filled in with a sample load. Change anything you like:
          the engine checks the same trucks every time.
        </p>

        <ol className="demo-steps" aria-label="Demo progress">
          {DEMO_STEPS.map((step, index) => (
            <li
              className={`demo-step ${
                index < currentStep ? 'demo-step--done' : ''
              } ${index === currentStep ? 'demo-step--current' : ''}`}
              key={step}
              aria-current={index === currentStep ? 'step' : undefined}
            >
              <span className="demo-step__index" aria-hidden="true">
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="demo-step__label">{step}</span>
            </li>
          ))}
        </ol>

        <form className="form" onSubmit={handleSubmit}>
          <div className="demo-form-grid">
            <div className="field">
              <label htmlFor="demo-load-type">Load type</label>
              <select
                id="demo-load-type"
                value={loadTypeId}
                onChange={(event) => setLoadTypeId(event.target.value)}
              >
                {DEMO_LOAD_TYPES.map((loadType) => (
                  <option key={loadType.id} value={loadType.id}>
                    {loadType.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="demo-weight">Weight (kg)</label>
              <input
                id="demo-weight"
                {...WEIGHT_INPUT_PROPS}
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="demo-deadline">Deadline</label>
              <input
                id="demo-deadline"
                type="date"
                value={deadline}
                onChange={(event) => setDeadline(event.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="demo-origin">Origin</label>
              <select
                id="demo-origin"
                value={origin}
                onChange={(event) => setOrigin(event.target.value)}
              >
                {NIGERIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>

            <div className="field demo-field-wide">
              <label htmlFor="demo-destination">Destination</label>
              <select
                id="demo-destination"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
              >
                {NIGERIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="demo-form-actions">
            <button className="button demo-light-button" type="submit">
              Find a truck
            </button>

            {running ? (
              <button
                className="button button--secondary"
                type="button"
                onClick={skipAnimation}
              >
                Skip animation
              </button>
            ) : null}
          </div>
        </form>

        <div className="demo-quick-fill">
          <p className="demo-quick-fill__label label-caps">Quick fill</p>
          <div className="demo-chips">
            <button
              className="demo-chip"
              type="button"
              onClick={() => fillSample('fresh_produce', 1200, 'Lagos', 'Kano')}
            >
              Tomatoes, Lagos to Kano
            </button>
            <button
              className="demo-chip"
              type="button"
              onClick={() => fillSample('dry_grains', 1500, 'Lagos', 'Kano')}
            >
              Maize, Lagos to Kano
            </button>
          </div>
        </div>
      </section>

      {plan ? (
        <section className="section">
          <h2>Checking {candidateTrips.length} trucks</h2>
          <p className="meta">
            Every truck is checked the same way: the cargo type, the space, the
            route, the deadline and the loads that are already on board.
          </p>

          <ol className="demo-trips">
            {candidateTrips.map((trip, tripIndex) => {
              const progress = tripProgress(plan, applied, tripIndex)
              const shown = plan.checks[tripIndex].slice(
                0,
                progress.checksShown,
              )
              const rejected =
                progress.verdict && progress.verdict.kind === 'verdict'
                  ? progress.verdict.rejected
                  : null
              const reason =
                progress.verdict && progress.verdict.kind === 'verdict'
                  ? progress.verdict.reason
                  : null

              return (
                <li
                  className={`demo-trip ${
                    rejected === true ? 'demo-trip--rejected' : ''
                  } ${
                    rejected === false ? 'demo-trip--matched' : ''
                  } ${shown.length === 0 ? 'demo-trip--waiting' : ''}`}
                  key={trip.id}
                >
                  <p className="demo-trip__route">
                    {trip.origin} to {trip.destination}
                    {trip.via_states.length > 0
                      ? ` (via ${trip.via_states.join(', ')})`
                      : ''}
                  </p>

                  {shown.length === 0 ? (
                    <p className="meta">Waiting to be checked...</p>
                  ) : null}

                  {shown.length > 0 ? (
                    <ul className="demo-checks">
                      {shown.map((check) => (
                        <li
                          className={`demo-check demo-check--${
                            check.passed ? 'pass' : 'fail'
                          }`}
                          key={check.key}
                        >
                          <span className="demo-check__mark" aria-hidden="true">
                            {check.passed ? '✓' : '✗'}
                          </span>
                          <span className="demo-check__body">
                            <span className="demo-check__label label-caps">
                              {check.label}
                            </span>
                            <span className="demo-check__detail">
                              {check.detail}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {rejected === true ? (
                    <p className="demo-trip__reason">{reason}</p>
                  ) : null}

                  {rejected === false ? (
                    <p className="badge badge--accepted">This truck can carry it</p>
                  ) : null}
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      {finished && plan ? (
        <section className="section">
          <h2>The best trucks for this load</h2>

          {plan.matches.length === 0 ? (
            <p className="meta">
              None of the trucks around can carry this load. Change the load
              and look again.
            </p>
          ) : null}

          <ol className="demo-matches">
            {quotedMatches.map((match, index) => (
              <li
                className={`demo-match ${
                  selectedTripId === match.trip.id ? 'demo-match--selected' : ''
                }`}
                key={match.trip.id}
              >
                <p className="demo-match__rank label-caps">
                  {index === 0 ? 'Best match' : `Match ${index + 1}`}
                </p>
                <p className="demo-match__route">
                  {match.trip.origin} to {match.trip.destination}
                  {match.trip.via_states.length > 0
                    ? ` (via ${match.trip.via_states.join(', ')})`
                    : ''}
                </p>
                <p className="demo-match__why">{match.why}</p>
                <p className="meta demo-meta-line">
                  Leaves {formatDateTime(match.trip.departs_at)} ·{' '}
                  {formatNumber(match.trip.remaining_capacity_kg)} kg of space
                  left · uses {Math.round(match.fill_ratio * 100)}% of that
                  space
                </p>

                {match.quote ? (
                  <PriceQuote quote={match.quote.quote} title="Your share" />
                ) : null}

                {match.trip.driver ? (
                  <DriverCard driver={match.trip.driver} />
                ) : null}

                {match.trip.id === data.ownerTrip.id ? (
                  <p className="meta">
                    This is the truck from the other side of the demo. Send a
                    request here, then switch to the truck owner to answer it.
                  </p>
                ) : null}

                {match.trip.id === data.trips[0].id &&
                data.coLoads.length > 0 ? (
                  <div className="demo-co-loads">
                    <p className="meta">
                      {data.coLoads.length}{' '}
                      {data.coLoads.length === 1
                        ? 'farmer has'
                        : 'farmers have'}{' '}
                      already booked part of this truck&apos;s space. Each one
                      pays only its share of the full-truck price for the
                      weight it uses.
                    </p>

                    <ul className="list">
                      {data.coLoads.map((coLoad) => (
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

                <div className="demo-form-actions">
                  <button
                    className={`button button--small ${
                      selectedTripId === match.trip.id
                        ? ''
                        : 'button--secondary'
                    }`}
                    type="button"
                    onClick={() => simulateTruck(match.trip.id)}
                  >
                    Simulate this truck
                  </button>

                  {match.trip.id === data.ownerTrip.id ? (
                    ownerRequestStatus === 'requested' ? (
                      <span className="badge badge--pending">
                        Request sent - switch to the truck owner to answer
                      </span>
                    ) : ownerRequestStatus === 'accepted' ? (
                      <span className="badge badge--accepted">
                        The truck owner accepted your request
                      </span>
                    ) : ownerRequestStatus === 'declined' ? (
                      <span className="badge badge--declined">
                        The truck owner declined this request
                      </span>
                    ) : (
                      <button
                        className="button button--secondary button--small"
                        type="button"
                        onClick={() =>
                          submitted && onRequest(submitted, match.trip.id)
                        }
                      >
                        Request this truck owner
                      </button>
                    )
                  ) : null}
                </div>
              </li>
            ))}
          </ol>

          {plan.rejected.length > 0 ? (
            <p className="meta">
              {plan.rejected.length} of the {candidateTrips.length} trucks were
              rejected. The reason is on each one of them above.
            </p>
          ) : null}
        </section>
      ) : null}

      {finished && selectedMatch && submitted ? (
        <section className="section" ref={journeyRef}>
          <h2>Simulate the rest of the journey</h2>
          <p className="meta">
            The request, the acceptance, the payment and every stage of the
            trip, one step at a time.
          </p>

          <JourneySimulator
            key={`${runId}-${selectedMatch.trip.id}-${simulationId}`}
            load={submitted}
            trip={selectedMatch.trip}
            perspective="farmer"
            autoStart={simulationId > 0}
            onStart={() => setJourneyStarted(true)}
            startAt={new Date(now.getTime() + 60 * 60 * 1000).toISOString()}
          />
        </section>
      ) : null}
    </div>
  )
}
