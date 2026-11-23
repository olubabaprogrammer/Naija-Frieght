// Pure duplicate-trip rules: the same truck on the same route may not have two
// open trips departing within an hour of each other.

export const DUPLICATE_TRIP_WINDOW_MINUTES = 60

const WINDOW_MS = DUPLICATE_TRIP_WINDOW_MINUTES * 60 * 1000

export type TripRoute = {
  truck_id: string
  origin: string
  destination: string
  via_states: readonly string[]
  departs_at: string | Date
}

function timeOf(value: string | Date): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime()
}

// The order of the states passed through is not part of the identity of the
// route here: the same set is the same route, whichever way it was typed.
function canonicalViaStates(states: readonly string[]): string {
  return [...states]
    .map((state) => state.trim())
    .filter(Boolean)
    .sort()
    .join('|')
}

export function isSameRoute(a: TripRoute, b: TripRoute): boolean {
  return (
    a.truck_id === b.truck_id &&
    a.origin === b.origin &&
    a.destination === b.destination &&
    canonicalViaStates(a.via_states) === canonicalViaStates(b.via_states)
  )
}

export function isWithinDuplicateWindow(a: TripRoute, b: TripRoute): boolean {
  const difference = Math.abs(timeOf(a.departs_at) - timeOf(b.departs_at))

  return Number.isFinite(difference) && difference <= WINDOW_MS
}

// The first existing trip that is the same truck, the same route and within
// an hour of the new departure, or null when the new trip is allowed.
export function findNearDuplicate<T extends TripRoute>(
  candidate: TripRoute,
  existing: readonly T[],
): T | null {
  for (const trip of existing) {
    if (isSameRoute(candidate, trip) && isWithinDuplicateWindow(candidate, trip)) {
      return trip
    }
  }

  return null
}
