// Reads the farmer's own loads, requests, payments and shipment stages for the overview, under RLS.

import type {
  SummaryLoad,
  SummaryMatch,
  SummaryPayment,
  SummaryStage,
} from '@/lib/farmer/summary'
import { getFarmerLoads } from '@/lib/queries/loads'
import { getFarmerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'

export type FarmerSummaryData = {
  loads: SummaryLoad[]
  matches: SummaryMatch[]
  payments: SummaryPayment[]
  stages: SummaryStage[]
}

// The data of the farmer overview. The load and match queries filter by the
// signed-in farmer, and the payment and shipment queries only return what the
// row level security lets the farmer see.
export async function getFarmerSummaryData(farmerId: string): Promise<{
  data: FarmerSummaryData
  error: string | null
}> {
  const loadsResult = await getFarmerLoads(farmerId)
  const requestsResult = await getFarmerRequests(farmerId)

  const matchIds = requestsResult.data.map((request) => request.id)

  const [paymentsResult, stagesResult] = await Promise.all([
    getPaymentsForMatches(matchIds),
    getShipmentEventsForMatches(matchIds),
  ])

  const errors = [
    loadsResult.error,
    requestsResult.error,
    paymentsResult.error,
    stagesResult.error,
  ].filter((error): error is string => Boolean(error))

  return {
    data: {
      loads: loadsResult.data.map((load) => ({
        id: load.id,
        status: load.status,
      })),
      matches: requestsResult.data.map((request) => ({
        id: request.id,
        status: request.status,
        initiated_by: request.initiated_by,
        created_at: request.created_at,
        accepted_at: request.accepted_at,
        load_origin: request.load_origin,
        load_destination: request.load_destination,
        agreed_price: request.agreed_price,
        offered_price: request.offered_price,
      })),
      payments: paymentsResult.data.map((payment) => ({
        match_id: payment.match_id,
        amount_kobo: payment.amount_kobo,
        status: payment.status,
        payout_status: payment.payout_status,
      })),
      stages: stagesResult.data.map((event) => ({
        match_id: event.match_id,
        stage: event.stage,
        created_at: event.created_at,
      })),
    },
    error: errors.length > 0 ? errors.join(' ') : null,
  }
}
