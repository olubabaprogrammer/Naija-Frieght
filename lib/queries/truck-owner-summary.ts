// Reads the truck owner's own trucks, trips, requests, payments and shipment stages for the overview, under RLS.

import type {
  SummaryMatch,
  SummaryPayment,
  SummaryStage,
  SummaryTrip,
  SummaryTruck,
} from '@/lib/truck-owner/summary'
import { getOwnerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'
import { getOwnerTrips, getOwnerTrucks } from '@/lib/queries/trucks'

export type TruckOwnerSummaryData = {
  trucks: SummaryTruck[]
  trips: SummaryTrip[]
  matches: SummaryMatch[]
  payments: SummaryPayment[]
  latestStages: SummaryStage[]
}

// The data of the truck owner overview. The truck, trip and match queries
// filter by the signed-in owner, and the payment and shipment queries only
// return what the row level security lets the owner see.
export async function getTruckOwnerSummaryData(ownerId: string): Promise<{
  data: TruckOwnerSummaryData
  error: string | null
}> {
  const trucksResult = await getOwnerTrucks(ownerId)
  const tripsResult = await getOwnerTrips(ownerId)
  const requestsResult = await getOwnerRequests(
    tripsResult.data.map((trip) => trip.id),
  )

  const matchIds = requestsResult.data.map((request) => request.id)

  const [paymentsResult, stagesResult] = await Promise.all([
    getPaymentsForMatches(matchIds),
    getShipmentEventsForMatches(matchIds),
  ])

  const errors = [
    trucksResult.error,
    tripsResult.error,
    requestsResult.error,
    paymentsResult.error,
    stagesResult.error,
  ].filter((error): error is string => Boolean(error))

  return {
    data: {
      trucks: trucksResult.data.map((truck) => ({
        id: truck.id,
        plate_number: truck.plate_number,
      })),
      trips: tripsResult.data.map((trip) => ({
        id: trip.id,
        status: trip.status,
      })),
      matches: requestsResult.data.map((request) => ({
        id: request.id,
        status: request.status,
        initiated_by: request.initiated_by,
        created_at: request.created_at,
        accepted_at: request.accepted_at,
        load_origin: request.load_origin,
        load_destination: request.load_destination,
        weight_kg: request.weight_kg,
        agreed_price: request.agreed_price,
        offered_price: request.offered_price,
        trip_origin: request.trip_origin,
        trip_destination: request.trip_destination,
        trip_via_states: request.trip_via_states,
        trip_full_truck_price: request.trip_full_truck_price,
        trip_truck_capacity_kg: request.trip_truck_capacity_kg,
      })),
      payments: paymentsResult.data.map((payment) => ({
        match_id: payment.match_id,
        amount_kobo: payment.amount_kobo,
        status: payment.status,
        payout_status: payment.payout_status,
      })),
      latestStages: stagesResult.data.map((event) => ({
        match_id: event.match_id,
        stage: event.stage,
        created_at: event.created_at,
      })),
    },
    error: errors.length > 0 ? errors.join(' ') : null,
  }
}
