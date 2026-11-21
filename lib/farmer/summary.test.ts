// Unit tests for the farmer dashboard summary: the counts, the money in kobo and naira, the action-needed items and the activity.

import { describe, expect, it } from 'vitest'
import {
  summarizeFarmerDashboard,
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
    agreed_price: null,
    offered_price: 50000,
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

describe('summarizeFarmerDashboard with empty data', () => {
  it('returns zeroes, no action and no activity', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [],
      payments: [],
      stages: [],
    })

    expect(summary.openLoads).toBe(0)
    expect(summary.pendingRequests).toBe(0)
    expect(summary.inProgress).toBe(0)
    expect(summary.delivered).toBe(0)
    expect(summary.escrowKobo).toBe(0)
    expect(summary.escrowNaira).toBe(0)
    expect(summary.escrowLabel).toBe('₦0.00')
    expect(summary.actionNeeded).toEqual([])
    expect(summary.activity).toEqual([])
  })
})

describe('the counts', () => {
  it('counts only the open loads', () => {
    const summary = summarizeFarmerDashboard({
      loads: [
        { id: 'load-1', status: 'open' },
        { id: 'load-2', status: 'open' },
        { id: 'load-3', status: 'matched' },
        { id: 'load-4', status: 'cancelled' },
      ],
      matches: [],
      payments: [],
      stages: [],
    })

    expect(summary.openLoads).toBe(2)
  })

  it('counts only the pending requests', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({ id: 'match-1', status: 'pending' }),
        match({ id: 'match-2', status: 'accepted' }),
        match({ id: 'match-3', status: 'declined' }),
        match({ id: 'match-4', status: 'pending' }),
      ],
      payments: [],
      stages: [],
    })

    expect(summary.pendingRequests).toBe(2)
  })

  it('counts a shipment once, at its latest stage', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ id: 'match-1', status: 'accepted' })],
      payments: [payment()],
      stages: [
        stage({ stage: 'picked_up', created_at: '2026-01-02T09:00:00.000Z' }),
        stage({ stage: 'in_transit', created_at: '2026-01-02T12:00:00.000Z' }),
      ],
    })

    expect(summary.inProgress).toBe(1)
    expect(summary.delivered).toBe(0)
  })

  it('counts delivered shipments separately', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({ id: 'match-1', status: 'accepted' }),
        match({ id: 'match-2', status: 'accepted' }),
      ],
      payments: [
        payment({ match_id: 'match-1', payout_status: 'released' }),
        payment({ match_id: 'match-2' }),
      ],
      stages: [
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
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ status: 'pending' })],
      stages: [stage({ stage: 'picked_up' })],
    })

    expect(summary.inProgress).toBe(0)
  })
})

describe('the money in escrow', () => {
  it('turns the kobo of the held payments into naira', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ amount_kobo: 150000 })],
      stages: [],
    })

    expect(summary.escrowKobo).toBe(150000)
    expect(summary.escrowNaira).toBe(1500)
    expect(summary.escrowLabel).toBe('₦1,500.00')
  })

  it('keeps the kobo of a non-round amount', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment({ amount_kobo: 123456 })],
      stages: [],
    })

    expect(summary.escrowKobo).toBe(123456)
    expect(summary.escrowNaira).toBe(1234.56)
    expect(summary.escrowLabel).toBe('₦1,234.56')
  })

  it('adds up every held payment and leaves the released and disputed ones out', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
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
      stages: [],
    })

    expect(summary.escrowKobo).toBe(350000)
    expect(summary.escrowLabel).toBe('₦3,500.00')
  })
})

describe('the action-needed items', () => {
  it('asks the farmer to pay an accepted request that is not paid yet', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'match-1',
          status: 'accepted',
          agreed_price: 75000,
          load_origin: 'Lagos',
          load_destination: 'Oyo',
        }),
      ],
      payments: [],
      stages: [],
    })

    expect(summary.actionNeeded).toHaveLength(1)
    expect(summary.actionNeeded[0]).toEqual({
      matchId: 'match-1',
      kind: 'payment',
      title: 'Pay for Lagos to Oyo',
      detail:
        'The truck owner accepted this request. Pay to secure the load.',
      amountLabel: '₦75,000.00',
    })
  })

  it('does not ask for payment when the payment is already paid', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment()],
      stages: [stage({ stage: 'in_transit' })],
    })

    expect(summary.actionNeeded.find((item) => item.kind === 'payment')).toBe(
      undefined,
    )
  })

  it('asks the farmer to confirm a load that has arrived', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'match-1',
          status: 'accepted',
          load_origin: 'Kano',
          load_destination: 'Kaduna',
        }),
      ],
      payments: [payment({ amount_kobo: 220000 })],
      stages: [stage({ stage: 'arrived' })],
    })

    expect(summary.actionNeeded).toHaveLength(1)
    expect(summary.actionNeeded[0]).toEqual({
      matchId: 'match-1',
      kind: 'confirm',
      title: 'Confirm delivery of Kano to Kaduna',
      detail:
        'The load has arrived. Confirm the delivery to release the payment.',
      amountLabel: '₦2,200.00',
    })
  })

  it('does not ask to confirm a load that has not arrived', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [match({ status: 'accepted' })],
      payments: [payment()],
      stages: [stage({ stage: 'in_transit' })],
    })

    expect(summary.actionNeeded.find((item) => item.kind === 'confirm')).toBe(
      undefined,
    )
  })

  it('puts the payment items before the confirmation items', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({ id: 'match-1', status: 'accepted' }),
        match({ id: 'match-2', status: 'accepted' }),
      ],
      payments: [
        payment({ match_id: 'match-1', status: 'pending' }),
        payment({ match_id: 'match-2' }),
      ],
      stages: [stage({ match_id: 'match-2', stage: 'arrived' })],
    })

    expect(summary.actionNeeded.map((item) => item.kind)).toEqual([
      'payment',
      'confirm',
    ])
  })
})

describe('the recent activity', () => {
  it('shows the shipment events and the request changes, newest first', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'match-1',
          status: 'accepted',
          created_at: '2026-01-01T09:00:00.000Z',
          accepted_at: '2026-01-01T10:00:00.000Z',
        }),
      ],
      payments: [payment()],
      stages: [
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
      'Request sent',
    ])
    expect(summary.activity[0].at).toBe('2026-01-02T12:00:00.000Z')
    expect(summary.activity[0].detail).toBe('Lagos to Ogun')
  })

  it('keeps only the latest eight lines', () => {
    const stages = Array.from({ length: 10 }, (_, index) =>
      stage({
        match_id: `match-${index}`,
        stage: 'in_transit',
        created_at: `2026-01-${String(index + 1).padStart(2, '0')}T09:00:00.000Z`,
      }),
    )

    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [],
      payments: [],
      stages,
    })

    expect(summary.activity).toHaveLength(8)
    expect(summary.activity[0].at).toBe('2026-01-10T09:00:00.000Z')
  })

  it('shows a declined request as activity', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'match-1',
          status: 'declined',
          created_at: '2026-01-01T09:00:00.000Z',
        }),
      ],
      payments: [],
      stages: [],
    })

    expect(summary.activity.map((item) => item.label)).toEqual([
      'Request sent',
      'Request declined',
    ])
  })
})

describe('the offers from drivers', () => {
  it('asks the farmer to accept or decline a pending offer', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'offer-1',
          status: 'pending',
          initiated_by: 'truck_owner',
          offered_price: 40000,
          load_origin: 'Lagos',
          load_destination: 'Ibadan',
        }),
      ],
      payments: [],
      stages: [],
    })

    expect(summary.actionNeeded).toHaveLength(1)
    expect(summary.actionNeeded[0]).toEqual({
      matchId: 'offer-1',
      kind: 'offer',
      title: 'Offer from a driver: Lagos to Ibadan',
      detail:
        'A driver offered a trip for this load. Accept or decline the offer.',
      amountLabel: '₦40,000.00',
    })
  })

  it('shows a received offer as activity', () => {
    const summary = summarizeFarmerDashboard({
      loads: [],
      matches: [
        match({
          id: 'offer-1',
          status: 'pending',
          initiated_by: 'truck_owner',
        }),
      ],
      payments: [],
      stages: [],
    })

    expect(summary.activity.map((item) => item.label)).toEqual([
      'Offer from a driver',
    ])
  })
})
