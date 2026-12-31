// The journey of a booked load in the demo: the request, the acceptance, the
// payment and every stage of the trip, one step at a time. The stages and the
// timeline come from the same modules the real app uses, only the timestamps
// are made up.

'use client'

import { useMemo, useState } from 'react'
import { RouteMapClient } from '@/app/components/route-map-client'
import { ShipmentTimeline } from '@/app/components/shipment-timeline'
import {
  buildTimeline,
  STAGE_LABELS,
  type ShipmentEvent,
  type ShipmentStage,
} from '@/lib/shipments/stages'
import type { MatchLoad, MatchTrip } from '@/lib/matching/engine'

const MS_PER_MINUTE = 60 * 1000
const MS_PER_HOUR = 60 * MS_PER_MINUTE
const MS_PER_DAY = 24 * MS_PER_HOUR

type Perspective = 'farmer' | 'truck_owner'

type JourneyStep = {
  key: string
  label: string
  detail: string
  at: string
  stage: ShipmentStage | null
}

// The steps of the journey, with the timestamps they would have.
function buildSteps(
  startAt: string,
  load: MatchLoad,
  perspective: Perspective,
): JourneyStep[] {
  const start = new Date(startAt).getTime()
  const cargo = load.load_type_id.replace(/_/g, ' ')

  const at = (offset: number) => new Date(start + offset).toISOString()

  return [
    {
      key: 'requested',
      label: 'Request sent',
      detail:
        perspective === 'farmer'
          ? `You asked a truck to carry ${cargo} from ${load.origin} to ${load.destination}.`
          : `A farmer asked your truck to carry ${cargo} from ${load.origin} to ${load.destination}.`,
      at: at(0),
      stage: null,
    },
    {
      key: 'accepted',
      label: 'Request accepted',
      detail:
        perspective === 'farmer'
          ? 'The truck owner accepted the request and agreed the price.'
          : 'You accepted the request and agreed the price.',
      at: at(10 * MS_PER_MINUTE),
      stage: null,
    },
    {
      key: 'paid',
      label: 'Payment secured',
      detail:
        'Demo payment, no real money. The money is held until the load is delivered.',
      at: at(25 * MS_PER_MINUTE),
      stage: null,
    },
    {
      key: 'picked_up',
      label: STAGE_LABELS.picked_up,
      detail:
        perspective === 'farmer'
          ? 'The truck owner marked the load as picked up.'
          : 'You marked the load as picked up.',
      at: at(MS_PER_DAY),
      stage: 'picked_up',
    },
    {
      key: 'in_transit',
      label: STAGE_LABELS.in_transit,
      detail: 'The load is on the road.',
      at: at(MS_PER_DAY + 6 * MS_PER_HOUR),
      stage: 'in_transit',
    },
    {
      key: 'arrived',
      label: STAGE_LABELS.arrived,
      detail: 'The truck reached the drop-off.',
      at: at(2 * MS_PER_DAY),
      stage: 'arrived',
    },
    {
      key: 'delivered',
      label: STAGE_LABELS.delivered,
      detail:
        perspective === 'farmer'
          ? 'You confirmed the delivery.'
          : 'The farmer confirmed the delivery.',
      at: at(2 * MS_PER_DAY + 2 * MS_PER_HOUR),
      stage: 'delivered',
    },
    {
      key: 'released',
      label: 'Payment released',
      detail: 'The money was released to the truck owner.',
      at: at(2 * MS_PER_DAY + 2 * MS_PER_HOUR + 5 * MS_PER_MINUTE),
      stage: null,
    },
  ]
}

export function JourneySimulator({
  load,
  trip,
  perspective,
  startAt,
  autoStart = false,
  onStart,
}: {
  load: MatchLoad
  trip: MatchTrip
  perspective: Perspective
  startAt: string
  autoStart?: boolean
  onStart?: () => void
}) {
  const steps = useMemo(
    () => buildSteps(startAt, load, perspective),
    [startAt, load, perspective],
  )

  const [step, setStep] = useState(autoStart ? 0 : -1)

  const applied = steps.slice(0, step + 1)
  const timeline = buildTimeline({
    requestedAt: applied.find((item) => item.key === 'requested')?.at ?? null,
    acceptedAt: applied.find((item) => item.key === 'accepted')?.at ?? null,
    paidAt: applied.find((item) => item.key === 'paid')?.at ?? null,
    events: applied
      .filter((item): item is JourneyStep & { stage: ShipmentStage } =>
        item.stage !== null,
      )
      .map((item) => ({
        stage: item.stage,
        created_at: item.at,
        note: item.detail,
      })),
  })

  const paid = step >= 2
  const released = step >= 7
  const complete = step === steps.length - 1

  function advance() {
    if (step < 0) onStart?.()
    setStep((value) => Math.min(value + 1, steps.length - 1))
  }

  // The stage the simulated journey is at, which is where the truck is shown
  // on the map.
  const stage =
    [...applied]
      .reverse()
      .find((item) => item.stage !== null)?.stage ?? null

  return (
    <div className="demo-journey">
      <p className="demo-journey__route">
        {load.origin} to {load.destination}
        {trip.via_states.length > 0
          ? ` (via ${trip.via_states.join(', ')})`
          : ''}
      </p>

      <p className="meta">
        Payment:{' '}
        <span className={`badge badge--${released ? 'released' : paid ? 'held' : 'pending'}`}>
          {released
            ? 'Released to the truck owner'
            : paid
              ? 'Held until the delivery'
              : 'Not paid yet'}
        </span>{' '}
        (demo payment, no real money)
      </p>

      {step >= 0 ? (
        <p className="demo-journey__current">{applied[applied.length - 1].detail}</p>
      ) : null}

      <RouteMapClient
        origin={trip.origin}
        viaStates={trip.via_states}
        destination={trip.destination}
        stage={stage}
      />

      <ShipmentTimeline entries={timeline} />

      <div className="demo-form-actions">
        <button
          className="button"
          type="button"
          onClick={advance}
          disabled={complete}
        >
          {step < 0
            ? 'Simulate the rest of the journey'
            : complete
              ? 'The journey is complete'
              : `Next: ${steps[step + 1].label}`}
        </button>
      </div>
    </div>
  )
}
