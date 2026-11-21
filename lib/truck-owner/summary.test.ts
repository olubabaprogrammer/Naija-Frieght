// Unit tests for the truck owner dashboard summary: the counts, the money in kobo and naira, the action-needed items and the activity.

import { describe, expect, it } from 'vitest'
import {
  summarizeTruckOwnerDashboard,
  type SummaryMatch,
  type SummaryPayment,
  type SummaryStage,
} from './summary'

function match(overrides: Partial<SummaryMatch> = {}): SummaryMatch {
  return {
    id: 'match-1',
    status: 'pending',
    created_at: '2026-01-01T09:00:00.000Z',
    accepted_at: null,
    load_origin: 'Lagos',
    load_destination: 'Ogun',
    weight_kg: 2500,
    agreed_price: null,
    offered_price: 50000,
    trip_origin: 'Lagos',
    trip_destination: 'Ogun',
    trip_via_states: [],
    trip_full_truck_price: null,
    trip_truck_capacity_kg: 10000,
    ...overrides,
  }
}

function payment(overrides: Partial<SummaryPayment> = {}): SummaryPayment {
  return {
    match_id: 'match-1',
    amount_kobo: 5000000,
    status: 'paid',
    payout_status: 'held',
    ...overrides,
  }
}

function stage(overrides: Partial<SummaryStage> = {}): SummaryStage {
  return {
    match_id: 'match-1',
    stage: 'picked_up',
    created_at: '2026-01-02T09:00:00.000Z',
    ...overrides,
  }
}

describe('summarizeTruckOwnerDashboard with empty data', () => {
  it('returns zeroes, no action and no activity', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [],
      payments: [],
      latestStages: [],
    })

    expect(summary.trucks).toBe(0)
    expect(summary.openTrips).toBe(0)
    expect(summary.pendingRequests).toBe(0)
    expect(summary.inProgress).toBe(0)
    expect(summary.delivered).toBe(0)
    expect(summary.securedKobo).toBe(0)
    expect(summary.securedNaira).toBe(0)
    expect(summary.securedLabel).toBe('₦0.00')
    expect(summary.releasedKobo).toBe(0)
    expect(summary.releasedNaira).toBe(0)
    expect(summary.releasedLabel).toBe('₦0.00')
    expect(summary.actionNeeded).toEqual([])
    expect(summary.activity).toEqual([])
  })
})

describe('the counts', () => {
  it('counts the trucks and only the open trips', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [{ id: 'truck-1' }, { id: 'truck-2' }],
      trips: [
        { id: 'trip-1', status: 'open' },
        { id: 'trip-2', status: 'open' },
        { id: 'trip-3', status: 'full' },
        { id: 'trip-4', status: 'cancelled' },
      ],
      matches: [],
      payments: [],
      latestStages: [],
    })

    expect(summary.trucks).toBe(2)
    expect(summary.openTrips).toBe(2)
  })

  it('counts only the pending requests', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({ id: 'match-1', status: 'pending' }),
        match({ id: 'match-2', status: 'accepted' }),
        match({ id: 'match-3', status: 'declined' }),
        match({ id: 'match-4', status: 'pending' }),
      ],
      payments: [],
      latestStages: [],
    })

    expect(summary.pendingRequests).toBe(2)
  })

  it('counts a shipment once, at its latest stage', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment()],
      latestStages: [
        stage({ stage: 'picked_up', created_at: '2026-01-02T09:00:00.000Z' }),
        stage({ stage: 'in_transit', created_at: '2026-01-02T12:00:00.000Z' }),
      ],
    })

    expect(summary.inProgress).toBe(1)
    expect(summary.delivered).toBe(0)
  })

  it('counts delivered shipments separately', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({ id: 'match-1', status: 'accepted' }),
        match({ id: 'match-2', status: 'accepted' }),
      ],
      payments: [
        payment({ match_id: 'match-1', payout_status: 'released' }),
        payment({ match_id: 'match-2' }),
      ],
      latestStages: [
        stage({
          match_id: 'match-1',
          stage: 'delivered',
          created_at: '2026-01-03T09:00:00.000Z',
        }),
        stage({
          match_id: 'match-2',
          stage: 'in_transit',
          created_at: '2026-01-03T09:00:00.000Z',
        }),
      ],
    })

    expect(summary.delivered).toBe(1)
    expect(summary.inProgress).toBe(1)
  })

  it('does not count an unpaid shipment as in progress', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ status: 'pending' })],
      latestStages: [stage({ stage: 'picked_up' })],
    })

    expect(summary.inProgress).toBe(0)
  })
})

describe('the money secured and released', () => {
  it('turns the kobo of the held payments into naira', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ amount_kobo: 150000 })],
      latestStages: [],
    })

    expect(summary.securedKobo).toBe(150000)
    expect(summary.securedNaira).toBe(1500)
    expect(summary.securedLabel).toBe('₦1,500.00')
  })

  it('keeps the kobo of a non-round amount', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ amount_kobo: 123456 })],
      latestStages: [],
    })

    expect(summary.securedKobo).toBe(123456)
    expect(summary.securedNaira).toBe(1234.56)
    expect(summary.securedLabel).toBe('₦1,234.56')
  })

  it('adds up the held and released payments separately', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({ id: 'match-1', status: 'accepted' }),
        match({ id: 'match-2', status: 'accepted' }),
        match({ id: 'match-3', status: 'accepted' }),
        match({ id: 'match-4', status: 'accepted' }),
      ],
      payments: [
        payment({ match_id: 'match-1', amount_kobo: 100000 }),
        payment({ match_id: 'match-2', amount_kobo: 250000 }),
        payment({
          match_id: 'match-3',
          amount_kobo: 300000,
          payout_status: 'released',
        }),
        payment({
          match_id: 'match-4',
          amount_kobo: 400000,
          payout_status: 'disputed',
        }),
      ],
      latestStages: [],
    })

    expect(summary.securedKobo).toBe(350000)
    expect(summary.securedLabel).toBe('₦3,500.00')
    expect(summary.releasedKobo).toBe(300000)
    expect(summary.releasedNaira).toBe(3000)
    expect(summary.releasedLabel).toBe('₦3,000.00')
  })
})

describe('the action-needed items', () => {
  it('asks the owner to accept or decline a pending request', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({
          id: 'match-1',
          status: 'pending',
          offered_price: 75000,
          load_origin: 'Lagos',
          load_destination: 'Oyo',
        }),
      ],
      payments: [],
      latestStages: [],
    })

    expect(summary.actionNeeded).toHaveLength(1)
    expect(summary.actionNeeded[0]).toEqual({
      matchId: 'match-1',
      kind: 'request',
      title: 'New request: Lagos to Oyo',
      detail:
        'A farmer asked your truck to carry this load. Accept or decline it.',
      amountLabel: '₦75,000.00',
    })
  })

  it('asks the owner to move a paid shipment to the next stage', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment({ amount_kobo: 220000 })],
      latestStages: [stage({ stage: 'picked_up' })],
    })

    expect(summary.actionNeeded).toHaveLength(1)
    expect(summary.actionNeeded[0]).toEqual({
      matchId: 'match-1',
      kind: 'stage',
      title: 'Update Lagos to Ogun',
      detail: 'The load is on the road. Mark it as in transit.',
      amountLabel: '₦2,200.00',
    })
  })

  it('asks the owner to start a paid shipment that has no stage yet', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment()],
      latestStages: [],
    })

    expect(summary.actionNeeded[0]?.detail).toBe(
      'The payment is secured. Mark the load as picked up.',
    )
  })

  it('does not ask for a stage once the load has arrived', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment()],
      latestStages: [stage({ stage: 'arrived' })],
    })

    expect(summary.actionNeeded.find((item) => item.kind === 'stage')).toBe(
      undefined,
    )
  })

  it('does not ask for a stage when the payment is not held', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment({ payout_status: 'disputed' })],
      latestStages: [stage({ stage: 'picked_up' })],
    })

    expect(summary.actionNeeded.find((item) => item.kind === 'stage')).toBe(
      undefined,
    )
  })

  it('puts the requests before the stage updates', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({ id: 'match-1', status: 'pending' }),
        match({ id: 'match-2', status: 'accepted' }),
      ],
      payments: [payment({ match_id: 'match-2' })],
      latestStages: [stage({ match_id: 'match-2', stage: 'picked_up' })],
    })

    expect(summary.actionNeeded.map((item) => item.kind)).toEqual([
      'request',
      'stage',
    ])
  })
})

describe('the recent activity', () => {
  it('shows the shipment events and the request changes, newest first', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({
          id: 'match-1',
          status: 'accepted',
          created_at: '2026-01-01T09:00:00.000Z',
          accepted_at: '2026-01-01T10:00:00.000Z',
        }),
      ],
      payments: [payment()],
      latestStages: [
        stage({
          stage: 'picked_up',
          created_at: '2026-01-02T09:00:00.000Z',
        }),
        stage({
          stage: 'in_transit',
          created_at: '2026-01-02T12:00:00.000Z',
        }),
      ],
    })

    expect(summary.activity.map((item) => item.label)).toEqual([
      'In transit',
      'Picked up',
      'Request accepted',
      'New request',
    ])
    expect(summary.activity[0].at).toBe('2026-01-02T12:00:00.000Z')
    expect(summary.activity[0].detail).toBe('Lagos to Ogun')
  })

  it('keeps only the latest eight lines', () => {
    const latestStages = Array.from({ length: 10 }, (_, index) =>
      stage({
        match_id: `match-${index}`,
        stage: 'in_transit',
        created_at: `2026-01-${String(index + 1).padStart(2, '0')}T09:00:00.000Z`,
      }),
    )

    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [],
      payments: [],
      latestStages,
    })

    expect(summary.activity).toHaveLength(8)
    expect(summary.activity[0].at).toBe('2026-01-10T09:00:00.000Z')
  })

  it('shows a declined request as activity', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({
          id: 'match-1',
          status: 'declined',
          created_at: '2026-01-01T09:00:00.000Z',
        }),
      ],
      payments: [],
      latestStages: [],
    })

    expect(summary.activity.map((item) => item.label)).toEqual([
      'New request',
      'Request declined',
    ])
  })
})

describe('the offers the owner sent', () => {
  it('does not ask the owner to answer their own pending offer', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({
          id: 'offer-1',
          status: 'pending',
          initiated_by: 'truck_owner',
        }),
      ],
      payments: [],
      latestStages: [],
    })

    expect(summary.actionNeeded).toHaveLength(0)
  })

  it('shows a sent offer as activity', () => {
    const summary = summarizeTruckOwnerDashboard({
      trucks: [],
      trips: [],
      matches: [
        match({
          id: 'offer-1',
          status: 'pending',
          initiated_by: 'truck_owner',
        }),
      ],
      payments: [],
      latestStages: [],
    })

    expect(summary.activity.map((item) => item.label)).toEqual(['Offer sent'])
  })
})
