// Pure rules for changing or deleting a truck: what a shipment in progress and
// the loads already booked on upcoming trips do and do not allow.

export type TruckTrip = {
  id: string
  status: string
  departs_at: string
  booked_kg: number
  booked_load_type_ids: string[]
}

export type TruckForChange = {
  capacity_kg: number
  load_type_ids: string[]
}

export type ChangeRule = {
  allowed: boolean
  reason: string | null
}

export type TruckChangeRules = {
  plate: ChangeRule
  capacity: ChangeRule
  loadTypes: ChangeRule
  delete: ChangeRule
  minimumCapacityKg: number
  lockedLoadTypeIds: string[]
}

export const SHIPMENT_IN_PROGRESS_REASON =
  'This truck has a shipment in progress (picked up, in transit or arrived), so its plate number, capacity and load types cannot change until it is delivered.'

export const DELETE_IN_PROGRESS_REASON =
  'This truck cannot be deleted while it has a shipment in progress (picked up, in transit or arrived).'

export const DELETE_OPEN_TRIPS_REASON =
  'This truck cannot be deleted while it has open trips. Cancel them first.'

// A trip is upcoming when it has not been cancelled or completed and it
// departs in the future. A full trip still carries the loads that filled it,
// so its booked kilogrammes count as well.
export function isUpcomingTrip(
  trip: TruckTrip,
  now: Date | string = new Date(),
): boolean {
  if (trip.status !== 'open' && trip.status !== 'full') return false

  const departsAt = new Date(trip.departs_at).getTime()

  if (Number.isNaN(departsAt)) return false

  return departsAt > new Date(now).getTime()
}

// The largest number of kilogrammes already booked on one upcoming trip. A
// capacity may never fall below it.
export function maximumBookedKg(
  trips: TruckTrip[],
  now: Date | string = new Date(),
): number {
  return trips
    .filter((trip) => isUpcomingTrip(trip, now))
    .reduce((max, trip) => Math.max(max, Math.max(0, trip.booked_kg)), 0)
}

// The load types already on an upcoming trip cannot be removed from the truck.
export function lockedLoadTypeIds(
  trips: TruckTrip[],
  now: Date | string = new Date(),
): string[] {
  const locked = new Set<string>()

  for (const trip of trips) {
    if (!isUpcomingTrip(trip, now)) continue

    for (const id of trip.booked_load_type_ids) {
      if (id) locked.add(id)
    }
  }

  return Array.from(locked).sort()
}

export function evaluateTruckChanges({
  truck,
  trips,
  shipmentInProgress,
  now = new Date(),
}: {
  truck: TruckForChange
  trips: TruckTrip[]
  shipmentInProgress: boolean
  now?: Date | string
}): TruckChangeRules {
  const minimumCapacityKg = Math.max(0, maximumBookedKg(trips, now))
  const minimumLabel = minimumCapacityKg.toLocaleString('en-NG')
  const locked = lockedLoadTypeIds(trips, now)
  const cancelOpenTrips = trips.some((trip) => trip.status === 'open')

  return {
    plate: {
      allowed: !shipmentInProgress,
      reason: shipmentInProgress ? SHIPMENT_IN_PROGRESS_REASON : null,
    },
    capacity: {
      allowed: !shipmentInProgress,
      reason: shipmentInProgress
        ? SHIPMENT_IN_PROGRESS_REASON
        : minimumCapacityKg > 0
          ? `The capacity cannot be less than ${minimumLabel} kg, which is already booked on an upcoming trip.`
          : null,
    },
    loadTypes: {
      allowed: !shipmentInProgress,
      reason: shipmentInProgress
        ? SHIPMENT_IN_PROGRESS_REASON
        : locked.length > 0
          ? 'A load type that is already booked on an upcoming trip cannot be removed.'
          : null,
    },
    delete: {
      allowed: !shipmentInProgress && !cancelOpenTrips,
      reason: shipmentInProgress
        ? DELETE_IN_PROGRESS_REASON
        : cancelOpenTrips
          ? DELETE_OPEN_TRIPS_REASON
          : null,
    },
    minimumCapacityKg,
    lockedLoadTypeIds: locked,
  }
}

// The reason a new capacity cannot be saved, or null when it can.
export function capacityChangeReason({
  newCapacityKg,
  minimumCapacityKg,
  shipmentInProgress,
}: {
  newCapacityKg: number
  minimumCapacityKg: number
  shipmentInProgress: boolean
}): string | null {
  if (shipmentInProgress) return SHIPMENT_IN_PROGRESS_REASON

  if (!Number.isFinite(newCapacityKg) || newCapacityKg < minimumCapacityKg) {
    return `The capacity cannot be less than ${minimumCapacityKg.toLocaleString('en-NG')} kg, which is already booked on an upcoming trip.`
  }

  return null
}
