// Unit tests for the pure shipment logic: the order of the stages, the permissions and the timeline.

import { describe, expect, it } from 'vitest'
import {
  ADVANCE_STAGES,
  STAGE_ORDER,
  buildTimeline,
  canAdvance,
  canConfirmDelivery,
  canReportProblem,
  currentStage,
  isDisputed,
  nextStage,
  type PaymentState,
  type ShipmentEvent,
} from './stages'

const paid: PaymentState = { status: 'paid', payout_status: 'held' }
const unpaid: PaymentState = { status: 'pending', payout_status: 'held' }
const disputed: PaymentState = { status: 'paid', payout_status: 'disputed' }

function makeEvent(
  stage: ShipmentEvent['stage'],
  createdAt: string,
  note: string | null = null,
): ShipmentEvent {
  return { stage, created_at: createdAt, note }
}

describe('the order of the stages', () => {
  it('moves from picked up to in transit to arrived', () => {
    expect(ADVANCE_STAGES).toEqual(['picked_up', 'in_transit', 'arrived'])
    expect(STAGE_ORDER).toEqual([
      'picked_up',
      'in_transit',
      'arrived',
      'delivered',
    ])
  })

  it('starts at picked up when nothing has happened yet', () => {
    expect(nextStage(null)).toBe('picked_up')
  })

  it('gives the stage that comes after the current one', () => {
    expect(nextStage('picked_up')).toBe('in_transit')
    expect(nextStage('in_transit')).toBe('arrived')
  })

  it('never skips a stage', () => {
    expect(nextStage('picked_up')).not.toBe('arrived')
    expect(nextStage('in_transit')).not.toBe('delivered')
  })

  it('never goes backwards', () => {
    expect(nextStage('arrived')).toBeNull()
    expect(nextStage('delivered')).toBeNull()
    expect(nextStage('disputed')).toBeNull()
  })
})

describe('who may do what', () => {
  it('lets the truck owner move the shipment forward', () => {
    expect(canAdvance('truck_owner', 'picked_up', paid).allowed).toBe(true)
    expect(canAdvance('truck_owner', null, paid).allowed).toBe(true)
    expect(canAdvance('truck_owner', 'in_transit', paid).allowed).toBe(true)
  })

  it('does not let the farmer move the shipment forward', () => {
    const permission = canAdvance('farmer', 'picked_up', paid)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('truck')
  })

  it('does not let the truck owner confirm the delivery', () => {
    const permission = canConfirmDelivery('truck_owner', 'arrived', paid)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('farmer')
  })

  it('lets the farmer confirm the delivery once the load has arrived', () => {
    expect(canConfirmDelivery('farmer', 'arrived', paid).allowed).toBe(true)
    expect(canConfirmDelivery('farmer', 'in_transit', paid).allowed).toBe(false)
    expect(canConfirmDelivery('farmer', null, paid).allowed).toBe(false)
  })

  it('lets the farmer report a problem only between pick up and delivery', () => {
    expect(canReportProblem('farmer', 'picked_up', paid).allowed).toBe(true)
    expect(canReportProblem('farmer', 'in_transit', paid).allowed).toBe(true)
    expect(canReportProblem('farmer', 'arrived', paid).allowed).toBe(true)
    expect(canReportProblem('farmer', null, paid).allowed).toBe(false)
    expect(canReportProblem('farmer', 'delivered', paid).allowed).toBe(false)
  })

  it('does not let the truck owner report a problem', () => {
    const permission = canReportProblem('truck_owner', 'in_transit', paid)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('farmer')
  })
})

describe('a shipment that is blocked', () => {
  it('cannot move forward while the payment is not paid', () => {
    const permission = canAdvance('truck_owner', 'picked_up', unpaid)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('not paid')
  })

  it('cannot confirm the delivery while the payment is not paid', () => {
    expect(canConfirmDelivery('farmer', 'arrived', unpaid).allowed).toBe(false)
  })

  it('cannot move forward after a dispute', () => {
    const permission = canAdvance('truck_owner', 'in_transit', disputed)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('under review')
  })

  it('cannot confirm the delivery after a dispute', () => {
    const permission = canConfirmDelivery('farmer', 'arrived', disputed)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('under review')
  })

  it('cannot report a second problem after a dispute', () => {
    expect(canReportProblem('farmer', 'in_transit', disputed).allowed).toBe(false)
  })

  it('cannot move forward when the payment is no longer held', () => {
    const released: PaymentState = { status: 'paid', payout_status: 'released' }

    expect(canAdvance('truck_owner', 'arrived', released).allowed).toBe(false)
  })

  it('cannot move forward when the load has already arrived', () => {
    const permission = canAdvance('truck_owner', 'arrived', paid)

    expect(permission.allowed).toBe(false)
    expect(permission.reason).toContain('arrived')
  })
})

describe('the current stage of a shipment', () => {
  it('is the last stage that happened', () => {
    const events = [
      makeEvent('picked_up', '2027-01-02T08:00:00.000Z'),
      makeEvent('in_transit', '2027-01-02T11:00:00.000Z'),
    ]

    expect(currentStage(events)).toBe('in_transit')
    expect(currentStage([])).toBeNull()
  })

  it('ignores a dispute, which stops the shipment', () => {
    const events = [
      makeEvent('picked_up', '2027-01-02T08:00:00.000Z'),
      makeEvent('disputed', '2027-01-02T12:00:00.000Z', 'The load was damaged.'),
    ]

    expect(currentStage(events)).toBe('picked_up')
    expect(isDisputed(events)).toBe(true)
  })
})

describe('the timeline of a shipment', () => {
  it('lists the request, the acceptance, the payment and every stage', () => {
    const entries = buildTimeline({
      requestedAt: '2027-01-01T08:00:00.000Z',
      acceptedAt: '2027-01-01T09:00:00.000Z',
      paidAt: '2027-01-01T10:00:00.000Z',
      events: [makeEvent('picked_up', '2027-01-02T08:00:00.000Z')],
    })

    expect(entries.map((entry) => entry.key)).toEqual([
      'requested',
      'accepted',
      'paid',
      'picked_up',
      'in_transit',
      'arrived',
      'delivered',
    ])
  })

  it('keeps the timestamp of every stage that happened', () => {
    const entries = buildTimeline({
      requestedAt: '2027-01-01T08:00:00.000Z',
      acceptedAt: '2027-01-01T09:00:00.000Z',
      paidAt: '2027-01-01T10:00:00.000Z',
      events: [
        makeEvent('picked_up', '2027-01-02T08:00:00.000Z'),
        makeEvent('in_transit', '2027-01-02T11:00:00.000Z'),
      ],
    })

    const pickedUp = entries.find((entry) => entry.key === 'picked_up')

    expect(pickedUp?.done).toBe(true)
    expect(pickedUp?.timestamp).toBe('2027-01-02T08:00:00.000Z')
  })

  it('leaves the stages that have not happened yet unfinished', () => {
    const entries = buildTimeline({
      requestedAt: '2027-01-01T08:00:00.000Z',
      acceptedAt: '2027-01-01T09:00:00.000Z',
      paidAt: '2027-01-01T10:00:00.000Z',
      events: [makeEvent('picked_up', '2027-01-02T08:00:00.000Z')],
    })

    const inTransit = entries.find((entry) => entry.key === 'in_transit')
    const arrived = entries.find((entry) => entry.key === 'arrived')
    const delivered = entries.find((entry) => entry.key === 'delivered')

    expect(inTransit?.done).toBe(false)
    expect(inTransit?.timestamp).toBeNull()
    expect(arrived?.done).toBe(false)
    expect(delivered?.done).toBe(false)
  })

  it('adds the dispute at the end with the note of the farmer', () => {
    const entries = buildTimeline({
      requestedAt: '2027-01-01T08:00:00.000Z',
      acceptedAt: '2027-01-01T09:00:00.000Z',
      paidAt: '2027-01-01T10:00:00.000Z',
      events: [
        makeEvent('picked_up', '2027-01-02T08:00:00.000Z'),
        makeEvent('disputed', '2027-01-02T12:00:00.000Z', 'The load was damaged.'),
      ],
    })

    const dispute = entries.find((entry) => entry.key === 'disputed')

    expect(dispute?.done).toBe(true)
    expect(dispute?.disputed).toBe(true)
    expect(dispute?.detail).toBe('The load was damaged.')
    expect(entries[entries.length - 1].key).toBe('disputed')
  })
})
