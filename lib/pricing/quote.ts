// The quote of a load on a trip: the fair share of the full-truck price,
// worked out from the route of the trip and from the load. The caller passes
// in the numbers it read from the database, so this module stays pure.

import { buildRoute, routeDistanceKm } from '@/lib/geo/route'
import { computeQuote, distanceAlongRoute, type Quote } from '@/lib/pricing/share'
import { toBreakdown, type PriceBreakdown } from '@/lib/pricing/breakdown'

export type QuoteLoad = {
  weight_kg: number
  origin: string
  destination: string
}

export type QuoteTrip = {
  origin: string
  destination: string
  via_states: string[]
  // The price of the whole route with a full truck, or null when the trip has
  // no such price and the farmer and the owner agree a price by hand.
  full_truck_price?: number | null
  // How much the truck can carry, in kg.
  truck_capacity_kg?: number | null
}

export type MatchQuote = {
  quote: Quote
  breakdown: PriceBreakdown
}

// The quote of one load on one trip, or null when there is none: the trip has
// no full-truck price, or the route of the trip does not cover the load, so
// there is no fair share to work out.
export function quoteForLoad(
  load: QuoteLoad,
  trip: QuoteTrip,
): MatchQuote | null {
  const fullTruckPrice = trip.full_truck_price
  const capacityKg = trip.truck_capacity_kg

  if (fullTruckPrice === null || fullTruckPrice === undefined) return null
  if (capacityKg === null || capacityKg === undefined) return null
  if (fullTruckPrice <= 0 || capacityKg <= 0) return null

  const points = buildRoute(trip.origin, trip.via_states, trip.destination)
  const routeKm = routeDistanceKm(points)
  const loadKm = distanceAlongRoute(points, load.origin, load.destination)

  if (!Number.isFinite(routeKm) || routeKm <= 0) return null
  if (loadKm === null || loadKm <= 0) return null

  const quote = computeQuote({
    fullTruckPrice,
    capacityKg,
    loadWeightKg: load.weight_kg,
    routeKm,
    loadKm,
  })

  return { quote, breakdown: toBreakdown(quote) }
}

// Attaches the quote to the matches of a load. A trip without a full-truck
// price keeps the old behaviour: no quote, and the farmer and the owner agree
// a price by hand. The order of the matches does not change.
export function attachQuotes<T extends { trip: QuoteTrip }>(
  matches: T[],
  load: QuoteLoad,
): (T & { quote: MatchQuote | null })[] {
  return matches.map((match) => ({
    ...match,
    quote: quoteForLoad(load, match.trip),
  }))
}
