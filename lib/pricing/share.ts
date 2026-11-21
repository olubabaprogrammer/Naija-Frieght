// The fair cost sharing between the loads on one truck: the share of the
// full-truck price that one load pays, worked out from its weight and from the
// part of the route it travels. Pure: no database, no browser.

import { distanceKm, type RoutePoint } from '@/lib/geo/route'
import { formatNaira, formatNumber } from '@/lib/format'

// Every load pays at least this much, so a small load is never free.
export const DEFAULT_MINIMUM_CHARGE = 1000

export type QuoteInput = {
  // The price of the whole route with a completely full truck, in naira.
  fullTruckPrice: number
  // How much the truck can carry, in kg.
  capacityKg: number
  // How much the load weighs, in kg.
  loadWeightKg: number
  // The length of the whole route of the trip, in km.
  routeKm: number
  // The part of the route the load travels, in km.
  loadKm: number
  // The least a load pays. Defaults to DEFAULT_MINIMUM_CHARGE.
  minimumCharge?: number
}

export type Quote = {
  // What the farmer pays, in naira, rounded down to the nearest naira.
  quote: number
  // The share of the capacity of the truck the load takes.
  weightShare: number
  // The share of the route the load travels.
  distanceShare: number
  // The share of the trip the load is: the weight times the distance.
  capacityShare: number
  fullTruckPrice: number
  // True when the minimum charge lifted the quote.
  appliedMinimum: boolean
  // True when the quote had to be cut back to the full-truck price.
  cappedAtFullPrice: boolean
  loadWeightKg: number
  capacityKg: number
  routeKm: number
  loadKm: number
  minimumCharge: number
}

// The distance in km along the route between two places of the route, or null
// when the route does not cover them in that order. The distance is measured
// leg by leg along the route, so a load that is picked up and dropped off in
// the middle of the trip only pays for the middle.
export function distanceAlongRoute(
  routePoints: readonly RoutePoint[],
  fromState: string,
  toState: string,
): number | null {
  const from = indexOfPlace(routePoints, fromState)
  const to = indexOfPlace(routePoints, toState)

  if (from === -1 || to === -1) return null
  if (to < from) return null

  let total = 0

  for (let index = from; index < to; index += 1) {
    const start = routePoints[index]
    const end = routePoints[index + 1]

    total += distanceKm(start.lat, start.lon, end.lat, end.lon)
  }

  return total
}

// The place of the route a state sits at, or -1 when the route does not go
// there. The comparison ignores the case and the spaces around the name.
function indexOfPlace(
  routePoints: readonly RoutePoint[],
  place: string,
): number {
  const wanted = place.trim().toLowerCase()

  return routePoints.findIndex(
    (point) => point.place.trim().toLowerCase() === wanted,
  )
}

// The quote of one load on one trip. The share of the truck is the share of
// the weight times the share of the distance: a load that is heavy and travels
// the whole way pays the whole price, and a load that is small and travels
// half the way pays a small part of it.
//
// The quote is rounded down to the nearest naira, is never below the minimum
// charge and is never above the full-truck price. A value that makes no sense
// is refused with an error, so a broken number never becomes a price.
export function computeQuote(input: QuoteInput): Quote {
  const minimumCharge = input.minimumCharge ?? DEFAULT_MINIMUM_CHARGE

  if (!Number.isFinite(input.fullTruckPrice) || input.fullTruckPrice <= 0) {
    throw new Error('The full-truck price must be more than zero.')
  }

  if (!Number.isFinite(input.capacityKg) || input.capacityKg <= 0) {
    throw new Error('The capacity of the truck must be more than zero.')
  }

  if (!Number.isFinite(input.loadWeightKg) || input.loadWeightKg <= 0) {
    throw new Error('The weight of the load must be more than zero.')
  }

  if (input.loadWeightKg > input.capacityKg) {
    throw new Error('The load is heavier than the truck can carry.')
  }

  if (!Number.isFinite(input.routeKm) || input.routeKm <= 0) {
    throw new Error('The length of the route must be more than zero.')
  }

  if (!Number.isFinite(input.loadKm) || input.loadKm <= 0) {
    throw new Error('The part of the route the load travels must be more than zero.')
  }

  if (input.loadKm > input.routeKm) {
    throw new Error('The load cannot travel further than the route of the trip.')
  }

  if (!Number.isFinite(minimumCharge) || minimumCharge < 0) {
    throw new Error('The minimum charge cannot be negative.')
  }

  const weightShare = input.loadWeightKg / input.capacityKg
  const distanceShare = input.loadKm / input.routeKm
  const capacityShare = weightShare * distanceShare

  const rawQuote = Math.floor(input.fullTruckPrice * capacityShare)
  const afterMinimum = Math.max(rawQuote, minimumCharge)
  const quote = Math.floor(Math.min(afterMinimum, input.fullTruckPrice))

  return {
    quote,
    weightShare,
    distanceShare,
    capacityShare,
    fullTruckPrice: input.fullTruckPrice,
    appliedMinimum: afterMinimum > rawQuote,
    cappedAtFullPrice: afterMinimum > input.fullTruckPrice,
    loadWeightKg: input.loadWeightKg,
    capacityKg: input.capacityKg,
    routeKm: input.routeKm,
    loadKm: input.loadKm,
    minimumCharge,
  }
}

// The quote in plain English: how much of the truck the load takes, how much
// of the route it travels and what that comes to.
export function describeQuote(quote: Quote): string[] {
  const lines = [
    `Your load is ${formatNumber(quote.loadWeightKg)} of ${formatNumber(quote.capacityKg)} kg (${percent(quote.weightShare)}).`,
    `It travels ${formatNumber(Math.round(quote.loadKm))} of ${formatNumber(Math.round(quote.routeKm))} km (${percent(quote.distanceShare)}).`,
    `That is ${percent(quote.capacityShare)} of the truck, so your share is ${formatNaira(quote.quote)}.`,
  ]

  if (quote.appliedMinimum) {
    lines.push(
      `The smallest share any load pays is ${formatNaira(quote.minimumCharge)}, so that is what you pay.`,
    )
  }

  if (quote.cappedAtFullPrice) {
    lines.push(
      `The share was cut back to the full-truck price of ${formatNaira(quote.fullTruckPrice)}.`,
    )
  }

  return lines
}

// A share as a percentage with no decimals.
function percent(share: number): string {
  return `${Math.round(share * 100)}%`
}
