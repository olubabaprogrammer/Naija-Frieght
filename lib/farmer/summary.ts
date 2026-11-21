// Pure farmer dashboard summary: turns the farmer's loads, requests, payments and shipment stages into the overview numbers, the action-needed items and the recent activity.

import { formatKobo, formatNaira } from '@/lib/format'
import { STAGE_LABELS, type ShipmentStage } from '@/lib/shipments/stages'

export type SummaryLoad = {
  id: string
  status: string
}

export type SummaryMatch = {
  id: string
  status: string
  initiated_by?: string
  created_at: string
  accepted_at?: string | null
  load_origin: string
  load_destination: string
  agreed_price?: number | null
  offered_price?: number | null
}

export type SummaryPayment = {
  match_id: string
  amount_kobo: number
  status: string
  payout_status: string
}

export type SummaryStage = {
  match_id: string
  stage: ShipmentStage
  created_at: string
}

export type FarmerActionItem = {
  matchId: string
  kind: 'offer' | 'payment' | 'confirm'
  title: string
  detail: string
  amountLabel: string | null
}

export type FarmerActivityItem = {
  id: string
  label: string
  detail: string
  at: string
}

export type FarmerSummary = {
  openLoads: number
  pendingRequests: number
  inProgress: number
  delivered: number
  escrowKobo: number
  escrowNaira: number
  escrowLabel: string
  actionNeeded: FarmerActionItem[]
  activity: FarmerActivityItem[]
}

// The stages of a shipment that is still on the road.
const IN_PROGRESS_STAGES: ShipmentStage[] = [
  'picked_up',
  'in_transit',
  'arrived',
]

// How many activity lines the overview shows.
const MAX_ACTIVITY = 8

// The action-needed items are shown in this order: the offers waiting for an
// answer, then the payments, then the delivery confirmations.
const ACTION_ORDER: Record<FarmerActionItem['kind'], number> = {
  offer: 0,
  payment: 1,
  confirm: 2,
}

export function summarizeFarmerDashboard(input: {
  loads: SummaryLoad[]
  matches: SummaryMatch[]
  payments: SummaryPayment[]
  stages: SummaryStage[]
}): FarmerSummary {
  const paymentByMatch = new Map(
    input.payments.map((payment) => [payment.match_id, payment]),
  )
  const matchById = new Map(input.matches.map((match) => [match.id, match]))
  const latestStageByMatch = latestStages(input.stages)

  const openLoads = input.loads.filter((load) => load.status === 'open').length
  const pendingRequests = input.matches.filter(
    (match) => match.status === 'pending',
  ).length

  let inProgress = 0
  let delivered = 0

  for (const [matchId, stage] of latestStageByMatch) {
    const payment = paymentByMatch.get(matchId)

    if (payment?.status !== 'paid') continue

    if (IN_PROGRESS_STAGES.includes(stage)) {
      inProgress += 1
    }

    if (stage === 'delivered') {
      delivered += 1
    }
  }

  // The money is in kobo in the database. The overview shows it in naira,
  // with the kobo total kept for the tests and the other callers.
  const escrowKobo = input.payments
    .filter(
      (payment) =>
        payment.status === 'paid' && payment.payout_status === 'held',
    )
    .reduce((total, payment) => total + payment.amount_kobo, 0)

  const actionNeeded: FarmerActionItem[] = []

  for (const match of input.matches) {
    const payment = paymentByMatch.get(match.id)
    const route = routeLabel(match)
    const stage = latestStageByMatch.get(match.id)

    if (match.status === 'pending' && match.initiated_by === 'truck_owner') {
      actionNeeded.push({
        matchId: match.id,
        kind: 'offer',
        title: `Offer from a driver: ${route}`,
        detail:
          'A driver offered a trip for this load. Accept or decline the offer.',
        amountLabel: amountLabelFor(match, payment),
      })
    }

    if (match.status === 'accepted' && payment?.status !== 'paid') {
      actionNeeded.push({
        matchId: match.id,
        kind: 'payment',
        title: `Pay for ${route}`,
        detail: 'The truck owner accepted this request. Pay to secure the load.',
        amountLabel: amountLabelFor(match, payment),
      })
    }

    if (
      payment?.status === 'paid' &&
      payment.payout_status === 'held' &&
      stage === 'arrived'
    ) {
      actionNeeded.push({
        matchId: match.id,
        kind: 'confirm',
        title: `Confirm delivery of ${route}`,
        detail:
          'The load has arrived. Confirm the delivery to release the payment.',
        amountLabel: formatKobo(payment.amount_kobo),
      })
    }
  }

  actionNeeded.sort((a, b) => ACTION_ORDER[a.kind] - ACTION_ORDER[b.kind])

  const activity: FarmerActivityItem[] = []

  for (const event of input.stages) {
    const match = matchById.get(event.match_id)

    activity.push({
      id: `stage-${event.match_id}-${event.stage}-${event.created_at}`,
      label: STAGE_LABELS[event.stage] ?? event.stage,
      detail: match ? routeLabel(match) : 'Shipment',
      at: event.created_at,
    })
  }

  for (const match of input.matches) {
    const route = routeLabel(match)

    activity.push({
      id: `request-${match.id}`,
      label:
        match.initiated_by === 'truck_owner'
          ? 'Offer from a driver'
          : 'Request sent',
      detail: route,
      at: match.created_at,
    })

    if (match.accepted_at) {
      activity.push({
        id: `accepted-${match.id}`,
        label: 'Request accepted',
        detail: route,
        at: match.accepted_at,
      })
    } else if (match.status === 'declined') {
      activity.push({
        id: `declined-${match.id}`,
        label: 'Request declined',
        detail: route,
        at: match.created_at,
      })
    }
  }

  activity.sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  )

  return {
    openLoads,
    pendingRequests,
    inProgress,
    delivered,
    escrowKobo,
    escrowNaira: escrowKobo / 100,
    escrowLabel: formatKobo(escrowKobo),
    actionNeeded,
    activity: activity.slice(0, MAX_ACTIVITY),
  }
}

// The latest stage of every shipment, by the time it was recorded.
function latestStages(stages: SummaryStage[]): Map<string, ShipmentStage> {
  const latest = new Map<string, SummaryStage>()

  for (const stage of stages) {
    const current = latest.get(stage.match_id)

    if (!current || new Date(stage.created_at) >= new Date(current.created_at)) {
      latest.set(stage.match_id, stage)
    }
  }

  return new Map(
    [...latest.entries()].map(([matchId, stage]) => [matchId, stage.stage]),
  )
}

function routeLabel(match: SummaryMatch): string {
  if (match.load_origin && match.load_destination) {
    return `${match.load_origin} to ${match.load_destination}`
  }

  return 'this load'
}

function amountLabelFor(
  match: SummaryMatch,
  payment: SummaryPayment | undefined,
): string | null {
  if (payment) return formatKobo(payment.amount_kobo)
  if (match.agreed_price !== null && match.agreed_price !== undefined) {
    return formatNaira(match.agreed_price)
  }
  if (match.offered_price !== null && match.offered_price !== undefined) {
    return formatNaira(match.offered_price)
  }

  return null
}
