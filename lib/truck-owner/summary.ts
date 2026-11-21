// Pure truck owner dashboard summary: turns the owner's trucks, trips, requests, payments and shipment stages into the overview numbers, the action-needed items and the recent activity.

import { formatKobo, formatNaira } from '@/lib/format'
import { STAGE_LABELS, type ShipmentStage } from '@/lib/shipments/stages'

export type SummaryTruck = {
  id: string
  plate_number?: string
}

export type SummaryTrip = {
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
  weight_kg: number
  agreed_price?: number | null
  offered_price?: number | null
  trip_origin: string
  trip_destination: string
  trip_via_states: string[]
  trip_full_truck_price: number | null
  trip_truck_capacity_kg: number | null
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

export type TruckOwnerActionItem = {
  matchId: string
  kind: 'request' | 'stage'
  title: string
  detail: string
  amountLabel: string | null
}

export type TruckOwnerActivityItem = {
  id: string
  label: string
  detail: string
  at: string
}

export type TruckOwnerSummary = {
  trucks: number
  openTrips: number
  pendingRequests: number
  inProgress: number
  delivered: number
  securedKobo: number
  securedNaira: number
  securedLabel: string
  releasedKobo: number
  releasedNaira: number
  releasedLabel: string
  actionNeeded: TruckOwnerActionItem[]
  activity: TruckOwnerActivityItem[]
}

// The stages of a shipment that is still on the road.
const IN_PROGRESS_STAGES: ShipmentStage[] = [
  'picked_up',
  'in_transit',
  'arrived',
]

// The stages the truck owner still has to move forward. Once the load has
// arrived, the farmer confirms the delivery, so it is not the owner's action.
const OWNER_STAGE_ACTIONS: ShipmentStage[] = ['picked_up', 'in_transit']

// How many activity lines the overview shows.
const MAX_ACTIVITY = 8

export function summarizeTruckOwnerDashboard(input: {
  trucks: SummaryTruck[]
  trips: SummaryTrip[]
  matches: SummaryMatch[]
  payments: SummaryPayment[]
  latestStages: SummaryStage[]
}): TruckOwnerSummary {
  const paymentByMatch = new Map(
    input.payments.map((payment) => [payment.match_id, payment]),
  )
  const matchById = new Map(input.matches.map((match) => [match.id, match]))
  const latestStageByMatch = latestStages(input.latestStages)

  const openTrips = input.trips.filter((trip) => trip.status === 'open').length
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
  const securedKobo = input.payments
    .filter(
      (payment) =>
        payment.status === 'paid' && payment.payout_status === 'held',
    )
    .reduce((total, payment) => total + payment.amount_kobo, 0)

  const releasedKobo = input.payments
    .filter(
      (payment) =>
        payment.status === 'paid' && payment.payout_status === 'released',
    )
    .reduce((total, payment) => total + payment.amount_kobo, 0)

  const actionNeeded: TruckOwnerActionItem[] = []

  for (const match of input.matches) {
    const payment = paymentByMatch.get(match.id)
    const route = routeLabel(match)
    const stage = latestStageByMatch.get(match.id)

    if (match.status === 'pending' && match.initiated_by !== 'truck_owner') {
      actionNeeded.push({
        matchId: match.id,
        kind: 'request',
        title: `New request: ${route}`,
        detail:
          'A farmer asked your truck to carry this load. Accept or decline it.',
        amountLabel: amountLabelFor(match, payment),
      })
    }

    if (
      match.status === 'accepted' &&
      payment?.status === 'paid' &&
      payment.payout_status === 'held' &&
      (stage === undefined || OWNER_STAGE_ACTIONS.includes(stage))
    ) {
      actionNeeded.push({
        matchId: match.id,
        kind: 'stage',
        title: `Update ${route}`,
        detail: stageDetail(stage),
        amountLabel: formatKobo(payment.amount_kobo),
      })
    }
  }

  actionNeeded.sort((a, b) =>
    a.kind === b.kind ? 0 : a.kind === 'request' ? -1 : 1,
  )

  const activity: TruckOwnerActivityItem[] = []

  for (const event of input.latestStages) {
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
        match.initiated_by === 'truck_owner' ? 'Offer sent' : 'New request',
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
    trucks: input.trucks.length,
    openTrips,
    pendingRequests,
    inProgress,
    delivered,
    securedKobo,
    securedNaira: securedKobo / 100,
    securedLabel: formatKobo(securedKobo),
    releasedKobo,
    releasedNaira: releasedKobo / 100,
    releasedLabel: formatKobo(releasedKobo),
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

function stageDetail(stage: ShipmentStage | undefined): string {
  if (stage === 'picked_up') {
    return 'The load is on the road. Mark it as in transit.'
  }

  if (stage === 'in_transit') {
    return 'The load is almost there. Mark it as arrived.'
  }

  return 'The payment is secured. Mark the load as picked up.'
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
