// Pure fit information for the marketplace: the five checks of the matching
// engine turned into badges, a plain-English verdict and an optional system
// quote. No database and no browser, so it can be unit tested.

import {
  explainTrip,
  type CompatibilityPair,
  type MatchCheck,
  type MatchLoad,
  type MatchTrip,
} from '@/lib/matching/engine'
import { quoteForLoad, type MatchQuote } from '@/lib/pricing/quote'

export type FitVerdict = 'Good fit' | 'Partial fit' | 'Mismatch'

export type FitBadge = {
  key: string
  label: string
  passed: boolean
  detail: string
}

export type FitResult = {
  // The checks in the order the engine makes them.
  badges: FitBadge[]
  verdict: FitVerdict
  // Every failed check in plain English.
  reasons: string[]
  // The checks the database will refuse at the acceptance: the load type and
  // the capacity of the truck.
  blocking: string[]
  // The checks that only warn: the route, the deadline and the mixing.
  warnings: string[]
  // True when the trip has a full-truck price and its route covers the load,
  // so the price can be worked out instead of typed.
  hasSystemQuote: boolean
  quote: MatchQuote | null
}

// The badge labels of the five checks. The engine's own labels are longer, so
// the cards use these and the detail page shows the full sentence.
const BADGE_LABELS: Record<string, string> = {
  load_type: 'Load type',
  capacity: 'Capacity',
  route: 'Route',
  deadline: 'Deadline',
  mixing: 'Mixing',
}

// A failed load type or capacity is a mismatch: the truck cannot carry this
// load at all. A failed route, deadline or mixing is only partial: the load
// may still be requested, but something has to be agreed with the driver.
const BLOCKING_CHECKS = new Set(['load_type', 'capacity'])

export function buildFit(
  load: MatchLoad,
  trip: MatchTrip,
  compatibility: CompatibilityPair[],
): FitResult {
  const checks = explainTrip(load, trip, compatibility)

  const badges: FitBadge[] = checks.map((check) => ({
    key: check.key,
    label: BADGE_LABELS[check.key] ?? check.label,
    passed: check.passed,
    detail: check.detail,
  }))

  const failed = checks.filter((check) => !check.passed)
  const blocking = failed
    .filter((check) => BLOCKING_CHECKS.has(check.key))
    .map((check) => check.key)
  const warnings = failed
    .filter((check) => !BLOCKING_CHECKS.has(check.key))
    .map((check) => check.key)

  const verdict = verdictFor(failed, blocking)
  const reasons = failed.length > 0
    ? failed.map((check) => check.detail)
    : ['Everything lines up: the truck carries the load, has the space, covers the route and leaves in time.']

  const priced = quoteFor(load, trip)

  return {
    badges,
    verdict,
    reasons,
    blocking,
    warnings,
    hasSystemQuote: priced.hasSystemQuote,
    quote: priced.quote,
  }
}

function verdictFor(failed: MatchCheck[], blocking: string[]): FitVerdict {
  if (blocking.length > 0) return 'Mismatch'
  if (failed.length > 0) return 'Partial fit'

  return 'Good fit'
}

// The quote, when the route is covered and the trip has a full-truck price.
// A load heavier than the whole truck has no quote: there is no fair share of
// a space that cannot hold it.
function quoteFor(
  load: MatchLoad,
  trip: MatchTrip,
): { hasSystemQuote: boolean; quote: MatchQuote | null } {
  const capacity = trip.truck_capacity_kg

  if (
    capacity === null ||
    capacity === undefined ||
    capacity <= 0 ||
    load.weight_kg > capacity
  ) {
    return { hasSystemQuote: false, quote: null }
  }

  const quote = quoteForLoad(
    {
      weight_kg: load.weight_kg,
      origin: load.origin,
      destination: load.destination,
    },
    {
      origin: trip.origin,
      destination: trip.destination,
      via_states: trip.via_states,
      full_truck_price: trip.full_truck_price ?? null,
      truck_capacity_kg: capacity,
    },
  )

  return { hasSystemQuote: quote !== null, quote }
}
