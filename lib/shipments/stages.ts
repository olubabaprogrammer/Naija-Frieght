// Pure shipment logic: the stages a booked load goes through, what each side may do at each stage and the timeline that is shown on the shipment page.

export type ShipmentStage =
  | 'picked_up'
  | 'in_transit'
  | 'arrived'
  | 'delivered'
  | 'disputed'

export type AdvanceStage = 'picked_up' | 'in_transit' | 'arrived'

export type ActorRole = 'farmer' | 'truck_owner'

export type PaymentState = {
  status: string
  payout_status: string
}

// The stages the truck owner moves the shipment through, in order.
export const ADVANCE_STAGES: readonly AdvanceStage[] = [
  'picked_up',
  'in_transit',
  'arrived',
]

// Every stage of the timeline, in the order they happen.
export const STAGE_ORDER: readonly ShipmentStage[] = [
  'picked_up',
  'in_transit',
  'arrived',
  'delivered',
]

export const STAGE_LABELS: Record<ShipmentStage, string> = {
  picked_up: 'Picked up',
  in_transit: 'In transit',
  arrived: 'Arrived',
  delivered: 'Delivered',
  disputed: 'Under review',
}

// The label of the button the truck owner presses for a stage.
export const STAGE_BUTTON_LABELS: Record<AdvanceStage, string> = {
  picked_up: 'Mark as picked up',
  in_transit: 'Mark as in transit',
  arrived: 'Mark as arrived',
}

export type ShipmentEvent = {
  stage: ShipmentStage
  created_at: string
  note: string | null
}

export type Permission = {
  allowed: boolean
  reason: string | null
}

const ALLOWED: Permission = { allowed: true, reason: null }

function denied(reason: string): Permission {
  return { allowed: false, reason }
}

// The stage that has to come after the given one, or null when the shipment
// cannot move any further. A shipment that has not started yet begins with
// 'picked_up'. A stage can never be skipped and never repeated.
export function nextStage(
  current: ShipmentStage | null,
): AdvanceStage | null {
  if (current === null) return 'picked_up'
  if (current === 'picked_up') return 'in_transit'
  if (current === 'in_transit') return 'arrived'

  return null
}

// The stage the shipment is at right now, ignoring a dispute (a dispute stops
// the shipment, it is not a step of the journey).
export function currentStage(
  events: ShipmentEvent[],
): ShipmentStage | null {
  const ordered = [...events].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  )

  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const event = ordered[index]
    if (event.stage === 'disputed') continue
    return event.stage
  }

  return null
}

// True when the farmer has reported a problem on this shipment.
export function isDisputed(events: ShipmentEvent[]): boolean {
  return events.some((event) => event.stage === 'disputed')
}

// A short label for the stage a shipment is at, for the dashboard badges.
export function currentStageLabel(events: ShipmentEvent[]): string {
  if (isDisputed(events)) return STAGE_LABELS.disputed

  const stage = currentStage(events)
  if (stage === null) return 'Not started'

  return STAGE_LABELS[stage]
}

// May the truck owner move the shipment to the next stage?
export function canAdvance(
  role: ActorRole,
  current: ShipmentStage | null,
  payment: PaymentState,
): Permission {
  if (role !== 'truck_owner') {
    return denied('Only the owner of the truck can move the shipment forward.')
  }

  if (isDisputedState(current, payment)) {
    return denied(
      'This shipment is under review. The farmer reported a problem, so it cannot move forward.',
    )
  }

  if (payment.status !== 'paid') {
    return denied('The farmer has not paid for this load yet.')
  }

  if (payment.payout_status !== 'held') {
    return denied(
      'The payment for this load is not held yet, so the shipment cannot move forward.',
    )
  }

  if (nextStage(current) === null) {
    return denied(
      'The load has arrived. The farmer confirms the delivery and releases the payment.',
    )
  }

  return ALLOWED
}

// May the farmer confirm the delivery and release the payment?
export function canConfirmDelivery(
  role: ActorRole,
  current: ShipmentStage | null,
  payment: PaymentState,
): Permission {
  if (role !== 'farmer') {
    return denied(
      'Only the farmer who owns this load can confirm the delivery.',
    )
  }

  if (isDisputedState(current, payment)) {
    return denied(
      'This shipment is under review. The payment is disputed, so the delivery cannot be confirmed.',
    )
  }

  if (payment.status !== 'paid') {
    return denied('The farmer has not paid for this load yet.')
  }

  if (payment.payout_status !== 'held') {
    return denied(
      'The payment for this load is not held yet, so there is nothing to release.',
    )
  }

  if (current !== 'arrived') {
    return denied(
      'The load has to arrive before the delivery can be confirmed.',
    )
  }

  return ALLOWED
}

// May the farmer report a problem on the way?
export function canReportProblem(
  role: ActorRole,
  current: ShipmentStage | null,
  payment: PaymentState,
): Permission {
  if (role !== 'farmer') {
    return denied(
      'Only the farmer who owns this load can report a problem.',
    )
  }

  if (isDisputedState(current, payment)) {
    return denied('A problem has already been reported for this shipment.')
  }

  if (current === null || !['picked_up', 'in_transit', 'arrived'].includes(current)) {
    return denied(
      'A problem can only be reported once the load has been picked up and before it is delivered.',
    )
  }

  return ALLOWED
}

// A dispute is either the current stage or the state of the payment.
function isDisputedState(
  current: ShipmentStage | null,
  payment: PaymentState,
): boolean {
  return current === 'disputed' || payment.payout_status === 'disputed'
}

export type TimelineEntry = {
  key: string
  label: string
  detail: string | null
  timestamp: string | null
  done: boolean
  disputed: boolean
}

// Builds the whole timeline of a shipment: the request, the acceptance, the
// payment and every stage the load went through. The stages that have not
// happened yet are in the list as well, so the page can grey them out.
export function buildTimeline(input: {
  requestedAt: string | null
  acceptedAt: string | null
  paidAt: string | null
  events: ShipmentEvent[]
}): TimelineEntry[] {
  const eventByStage = new Map<ShipmentStage, ShipmentEvent>()

  for (const event of input.events) {
    if (!eventByStage.has(event.stage)) {
      eventByStage.set(event.stage, event)
    }
  }

  const entries: TimelineEntry[] = [
    {
      key: 'requested',
      label: 'Request sent',
      detail: 'The farmer asked this truck to carry the load.',
      timestamp: input.requestedAt,
      done: Boolean(input.requestedAt),
      disputed: false,
    },
    {
      key: 'accepted',
      label: 'Request accepted',
      detail: 'The truck owner accepted the request and agreed the price.',
      timestamp: input.acceptedAt,
      done: Boolean(input.acceptedAt),
      disputed: false,
    },
    {
      key: 'paid',
      label: 'Payment secured',
      detail: 'The farmer paid. The money is held until the delivery.',
      timestamp: input.paidAt,
      done: Boolean(input.paidAt),
      disputed: false,
    },
  ]

  for (const stage of STAGE_ORDER) {
    const event = eventByStage.get(stage)

    entries.push({
      key: stage,
      label: STAGE_LABELS[stage],
      detail: event?.note ?? null,
      timestamp: event?.created_at ?? null,
      done: Boolean(event),
      disputed: false,
    })
  }

  const dispute = eventByStage.get('disputed')

  if (dispute) {
    entries.push({
      key: 'disputed',
      label: STAGE_LABELS.disputed,
      detail: dispute.note,
      timestamp: dispute.created_at,
      done: true,
      disputed: true,
    })
  }

  return entries
}
