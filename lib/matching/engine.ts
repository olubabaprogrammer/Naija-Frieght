// Pure matching engine: scores candidate trips for a load and explains every rejection.
// No database calls here - the caller passes in the trips, the load and the load compatibility rules.

export type MatchLoad = {
  id: string
  load_type_id: string
  weight_kg: number
  origin: string
  destination: string
  deadline: string | null
}

// The driver of a truck, as the farmer sees them before booking: who is
// driving and a short word about them. The phone number and the plate number
// are only present after an accepted match, so both may be null.
export type TripDriver = {
  id: string
  name: string | null
  phone: string | null
  avatar_url: string | null
  bio: string | null
  truck_plate: string | null
}

export type MatchTrip = {
  id: string
  truck_id: string
  origin: string
  destination: string
  via_states: string[]
  departs_at: string
  remaining_capacity_kg: number
  truck_load_type_ids: string[]
  accepted_load_type_ids: string[]
  // The price of the whole route with a full truck, or null when the trip
  // has no such price. The engine does not use it: it is read by the pricing
  // module, which works out the fair share of the price.
  full_truck_price?: number | null
  // How much the truck can carry, in kg. The engine uses the remaining
  // capacity, not this one.
  truck_capacity_kg?: number | null
  // How many loads are already booked on the trip. The engine does not use
  // it: the dashboards show it.
  accepted_load_count?: number
  // The driver of the truck, when the trip comes from the database or from
  // the demo data. The engine does not use it.
  driver?: TripDriver | null
}

export type CompatibilityPair = {
  type_a: string
  type_b: string
}

export type MatchResult = {
  trip: MatchTrip
  score: number
  why: string
  fill_ratio: number
  exact_route: boolean
}

export type RejectionReason = {
  trip: MatchTrip
  reason: string
}

// One check the engine makes about a trip and a load. The checks are the
// single source of truth: findMatches() and explainTrip() both use them.
export type MatchCheck = {
  key: string
  label: string
  passed: boolean
  detail: string
}

export type FindMatchesResult = {
  matches: MatchResult[]
  rejected: RejectionReason[]
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

// Two load types may share a truck when they are the same type or when the
// compatibility table lists them as a pair (in either order).
export function canShareTruck(
  typeA: string,
  typeB: string,
  compatibility: CompatibilityPair[],
): boolean {
  if (typeA === typeB) return true

  return compatibility.some(
    (pair) =>
      (pair.type_a === typeA && pair.type_b === typeB) ||
      (pair.type_a === typeB && pair.type_b === typeA),
  )
}

// The full route of a trip: origin, then the via states in travel order, then destination.
export function tripRoute(trip: MatchTrip): string[] {
  return [trip.origin, ...trip.via_states, trip.destination]
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium' }).format(date)
}

function formatKg(value: number): string {
  return new Intl.NumberFormat('en-NG').format(value)
}

// Scores the candidate trips for a load.
// Rejected trips come back with a plain-English reason; accepted trips are
// sorted best first (exact route, then fuller truck, then earlier departure).
export function findMatches(
  load: MatchLoad,
  trips: MatchTrip[],
  compatibility: CompatibilityPair[],
): FindMatchesResult {
  const matches: MatchResult[] = []
  const rejected: RejectionReason[] = []

  for (const trip of trips) {
    const rejection = rejectionReason(load, trip, compatibility)
    if (rejection) {
      rejected.push({ trip, reason: rejection })
      continue
    }

    const route = tripRoute(trip)
    const exactRoute = trip.origin === load.origin && trip.destination === load.destination
    const fillRatio = trip.remaining_capacity_kg > 0
      ? load.weight_kg / trip.remaining_capacity_kg
      : 0

    const departsAt = new Date(trip.departs_at).getTime()
    const daysAhead = Number.isNaN(departsAt) ? 0 : Math.max(0, (departsAt - Date.now()) / MS_PER_DAY)
    // Earlier departures score higher; 1 for a truck leaving today, 0 for one
    // leaving 90 days or more from now.
    const departureScore = Math.max(0, 1 - daysAhead / 90)

    // The score encodes the ranking order: the route decides first, then the
    // fill ratio, then how soon the truck leaves. The terms are scaled so a
    // better route always beats a better fill ratio, and a better fill ratio
    // always beats an earlier departure.
    const score =
      (exactRoute ? 2 : 1) * 1e14 +
      Math.round(fillRatio * 1e6) * 1e6 +
      Math.round(departureScore * 1000)

    const why = exactRoute
      ? `Direct route from ${load.origin} to ${load.destination}, with ${formatKg(trip.remaining_capacity_kg)} kg of space left.`
      : `Passes through ${load.origin} on the way to ${trip.destination}, with ${formatKg(trip.remaining_capacity_kg)} kg of space left.`

    matches.push({
      trip,
      score,
      why,
      fill_ratio: fillRatio,
      exact_route: exactRoute,
    })
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    return a.trip.departs_at.localeCompare(b.trip.departs_at)
  })

  return { matches, rejected }
}

// A load type as it is shown to the user: fresh_produce becomes fresh produce.
function typeLabel(loadTypeId: string): string {
  return loadTypeId.replace(/_/g, ' ')
}

// Does the truck carry this kind of load at all?
function checkLoadType(load: MatchLoad, trip: MatchTrip): MatchCheck {
  const carries = trip.truck_load_type_ids.includes(load.load_type_id)

  return {
    key: 'load_type',
    label: 'Carries this load type',
    passed: carries,
    detail: carries
      ? `This truck is set up to carry ${typeLabel(load.load_type_id)}.`
      : `This truck is not set up to carry ${typeLabel(load.load_type_id)}.`,
  }
}

// Is there enough space left on the truck for the load?
function checkCapacity(load: MatchLoad, trip: MatchTrip): MatchCheck {
  const fits = trip.remaining_capacity_kg >= load.weight_kg

  return {
    key: 'capacity',
    label: 'Enough capacity',
    passed: fits,
    detail: fits
      ? `There is room for the load: ${formatKg(trip.remaining_capacity_kg)} kg of space left for ${formatKg(load.weight_kg)} kg.`
      : `This truck only has ${formatKg(trip.remaining_capacity_kg)} kg of space left but the load weighs ${formatKg(load.weight_kg)} kg.`,
  }
}

// Does the route of the trip pick the load up before it drops it off?
function checkRoute(load: MatchLoad, trip: MatchTrip): MatchCheck {
  const route = tripRoute(trip)
  const originIndex = route.indexOf(load.origin)
  const destinationIndex = route.indexOf(load.destination)

  let passed = true
  let detail = `The route ${route.join(' to ')} picks up in ${load.origin} and drops off in ${load.destination}.`

  if (originIndex === -1) {
    passed = false
    detail = `This trip goes ${route.join(' to ')}, so it does not pass through ${load.origin}.`
  } else if (destinationIndex === -1) {
    passed = false
    detail = `This trip goes ${route.join(' to ')}, so it does not go to ${load.destination}.`
  } else if (originIndex > destinationIndex) {
    passed = false
    detail = `This trip travels the wrong way: it goes ${route.join(' to ')}, so it cannot pick up in ${load.origin} and drop off in ${load.destination}.`
  }

  return { key: 'route', label: 'Route covers origin before destination', passed, detail }
}

// Does the truck leave before the load has to be delivered?
function checkDeadline(load: MatchLoad, trip: MatchTrip): MatchCheck {
  if (!load.deadline) {
    return {
      key: 'deadline',
      label: 'Departs before the deadline',
      passed: true,
      detail: 'This load has no deadline, so the truck may leave whenever it does.',
    }
  }

  const deadline = new Date(load.deadline).getTime()
  const departsAt = new Date(trip.departs_at).getTime()

  if (Number.isNaN(deadline) || Number.isNaN(departsAt)) {
    return {
      key: 'deadline',
      label: 'Departs before the deadline',
      passed: true,
      detail: 'The deadline of this load cannot be read, so it is not held against the truck.',
    }
  }

  const late = departsAt > deadline

  return {
    key: 'deadline',
    label: 'Departs before the deadline',
    passed: !late,
    detail: late
      ? `The truck leaves on ${formatDate(trip.departs_at)}, after the deadline of ${formatDate(load.deadline)}.`
      : `The truck leaves on ${formatDate(trip.departs_at)}, before the deadline of ${formatDate(load.deadline)}.`,
  }
}

// Can the load travel on a truck that already carries other loads?
function checkMixing(
  load: MatchLoad,
  trip: MatchTrip,
  compatibility: CompatibilityPair[],
): MatchCheck {
  for (const bookedType of trip.accepted_load_type_ids) {
    if (!canShareTruck(load.load_type_id, bookedType, compatibility)) {
      return {
        key: 'mixing',
        label: 'Mixes safely with the loads already booked',
        passed: false,
        detail: `This truck already carries ${typeLabel(bookedType)}, which cannot travel with ${typeLabel(load.load_type_id)}.`,
      }
    }
  }

  if (trip.accepted_load_type_ids.length === 0) {
    return {
      key: 'mixing',
      label: 'Mixes safely with the loads already booked',
      passed: true,
      detail: 'Nothing else is booked on this truck, so there is nothing to mix with.',
    }
  }

  const booked = trip.accepted_load_type_ids.map(typeLabel).join(', ')

  return {
    key: 'mixing',
    label: 'Mixes safely with the loads already booked',
    passed: true,
    detail: `This truck already carries ${booked}, which can travel with ${typeLabel(load.load_type_id)}.`,
  }
}

// The checks the engine makes about one trip, in the order it makes them.
// The checks are always all made, so a caller can show the farmer every
// single one of them, but the first check that fails is the reason the trip
// is rejected.
export function explainTrip(
  load: MatchLoad,
  trip: MatchTrip,
  compatibility: CompatibilityPair[],
): MatchCheck[] {
  return [
    checkLoadType(load, trip),
    checkCapacity(load, trip),
    checkRoute(load, trip),
    checkDeadline(load, trip),
    checkMixing(load, trip, compatibility),
  ]
}

// The reason this trip cannot carry the load, or null when the trip works.
function rejectionReason(
  load: MatchLoad,
  trip: MatchTrip,
  compatibility: CompatibilityPair[],
): string | null {
  const failure = explainTrip(load, trip, compatibility).find((check) => !check.passed)

  return failure ? failure.detail : null
}
