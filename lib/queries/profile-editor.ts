// Reads the truck owner's trucks, their trips, the kilogrammes already booked
// and whether a shipment is in progress, for the Vehicles tab of the modal.

import type { TruckTrip } from '@/lib/trucks/change-rules'
import { getOwnerRequests } from '@/lib/queries/matches'
import { getPaymentsForMatches } from '@/lib/queries/payments'
import { getShipmentEventsForMatches } from '@/lib/queries/shipments'
import { getOwnerTrips, getOwnerTrucks } from '@/lib/queries/trucks'

export type EditorTruck = {
  id: string
  plate_number: string
  capacity_kg: number
  vehicle_type: string | null
  make_model: string | null
  year: number | null
  load_type_ids: string[]
  load_type_names: string[]
  trips: TruckTrip[]
  shipment_in_progress: boolean
}

export type ProfileEditorData = {
  trucks: EditorTruck[]
}

const IN_PROGRESS_STAGES = ['picked_up', 'in_transit', 'arrived']

export async function getProfileEditorData(ownerId: string): Promise<{
  data: ProfileEditorData
  error: string | null
}> {
  const [trucksResult, tripsResult] = await Promise.all([
    getOwnerTrucks(ownerId),
    getOwnerTrips(ownerId),
  ])

  const tripIds = tripsResult.data.map((trip) => trip.id)
  const requestsResult = await getOwnerRequests(tripIds)
  const matchIds = requestsResult.data.map((request) => request.id)

  const [paymentsResult, eventsResult] = await Promise.all([
    getPaymentsForMatches(matchIds),
    getShipmentEventsForMatches(matchIds),
  ])

  const errors = [
    trucksResult.error,
    tripsResult.error,
    requestsResult.error,
    paymentsResult.error,
    eventsResult.error,
  ].filter((error): error is string => Boolean(error))

  const acceptedByTrip = new Map<
    string,
    { bookedKg: number; loadTypeIds: Set<string> }
  >()

  for (const request of requestsResult.data) {
    if (request.status !== 'accepted') continue

    const entry = acceptedByTrip.get(request.trip_id) ?? {
      bookedKg: 0,
      loadTypeIds: new Set<string>(),
    }

    entry.bookedKg += request.weight_kg
    if (request.load_type_id) entry.loadTypeIds.add(request.load_type_id)
    acceptedByTrip.set(request.trip_id, entry)
  }

  const paidMatchIds = new Set(
    paymentsResult.data
      .filter((payment) => payment.status === 'paid')
      .map((payment) => payment.match_id),
  )

  const latestStageByMatch = new Map<string, string>()

  for (const event of eventsResult.data) {
    latestStageByMatch.set(event.match_id, event.stage)
  }

  const inProgressTripIds = new Set(
    requestsResult.data
      .filter(
        (request) =>
          request.status === 'accepted' &&
          paidMatchIds.has(request.id) &&
          IN_PROGRESS_STAGES.includes(
            latestStageByMatch.get(request.id) ?? '',
          ),
      )
      .map((request) => request.trip_id),
  )

  const trucks: EditorTruck[] = trucksResult.data.map((truck) => {
    const truckTrips = tripsResult.data.filter(
      (trip) => trip.truck_id === truck.id,
    )

    return {
      id: truck.id,
      plate_number: truck.plate_number,
      capacity_kg: truck.capacity_kg,
      vehicle_type: truck.vehicle_type,
      make_model: truck.make_model,
      year: truck.year,
      load_type_ids: truck.load_type_ids,
      load_type_names: truck.load_type_names,
      trips: truckTrips.map((trip) => {
        const accepted = acceptedByTrip.get(trip.id)

        return {
          id: trip.id,
          status: trip.status,
          departs_at: trip.departs_at,
          booked_kg: accepted?.bookedKg ?? 0,
          booked_load_type_ids: Array.from(accepted?.loadTypeIds ?? []),
        }
      }),
      shipment_in_progress: truckTrips.some((trip) =>
        inProgressTripIds.has(trip.id),
      ),
    }
  })

  return {
    data: { trucks },
    error: errors.length > 0 ? errors.join(' ') : null,
  }
}
