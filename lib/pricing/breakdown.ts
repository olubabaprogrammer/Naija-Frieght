// The snapshot of a quote that is stored with a match: the numbers the price
// was worked out from, so a later change of a price never rewrites the
// history of a shipment that was already agreed.

import type { Quote } from '@/lib/pricing/share'
import { describeQuote } from '@/lib/pricing/share'

export type PriceBreakdown = {
  // The method that worked the price out, so a future method can be told
  // apart from this one.
  method: 'cost_share'
  full_truck_price: number
  capacity_kg: number
  load_weight_kg: number
  route_km: number
  load_km: number
  weight_share: number
  distance_share: number
  capacity_share: number
  quote: number
  minimum_charge: number
  applied_minimum: boolean
  capped_at_full_price: boolean
}

// The snapshot of a quote, ready to be stored as jsonb.
export function toBreakdown(quote: Quote): PriceBreakdown {
  return {
    method: 'cost_share',
    full_truck_price: quote.fullTruckPrice,
    capacity_kg: quote.capacityKg,
    load_weight_kg: quote.loadWeightKg,
    route_km: quote.routeKm,
    load_km: quote.loadKm,
    weight_share: quote.weightShare,
    distance_share: quote.distanceShare,
    capacity_share: quote.capacityShare,
    quote: quote.quote,
    minimum_charge: quote.minimumCharge,
    applied_minimum: quote.appliedMinimum,
    capped_at_full_price: quote.cappedAtFullPrice,
  }
}

// The breakdown of a stored quote, read out in plain English.
export function describeBreakdown(breakdown: PriceBreakdown): string[] {
  return describeQuote({
    quote: breakdown.quote,
    weightShare: breakdown.weight_share,
    distanceShare: breakdown.distance_share,
    capacityShare: breakdown.capacity_share,
    fullTruckPrice: breakdown.full_truck_price,
    appliedMinimum: breakdown.applied_minimum,
    cappedAtFullPrice: breakdown.capped_at_full_price,
    loadWeightKg: breakdown.load_weight_kg,
    capacityKg: breakdown.capacity_kg,
    routeKm: breakdown.route_km,
    loadKm: breakdown.load_km,
    minimumCharge: breakdown.minimum_charge,
  })
}

// Reads a breakdown that came out of the database. A row that is not a
// breakdown of this shape is not one, and it is left out rather than shown as
// a broken price.
export function parseBreakdown(raw: unknown): PriceBreakdown | null {
  if (!raw || typeof raw !== 'object') return null

  const row = raw as Record<string, unknown>

  const quote = numberOf(row.quote)

  if (quote === null) return null

  return {
    method: 'cost_share',
    full_truck_price: numberOf(row.full_truck_price) ?? 0,
    capacity_kg: numberOf(row.capacity_kg) ?? 0,
    load_weight_kg: numberOf(row.load_weight_kg) ?? 0,
    route_km: numberOf(row.route_km) ?? 0,
    load_km: numberOf(row.load_km) ?? 0,
    weight_share: numberOf(row.weight_share) ?? 0,
    distance_share: numberOf(row.distance_share) ?? 0,
    capacity_share: numberOf(row.capacity_share) ?? 0,
    quote,
    minimum_charge: numberOf(row.minimum_charge) ?? 0,
    applied_minimum: row.applied_minimum === true,
    capped_at_full_price: row.capped_at_full_price === true,
  }
}

// A number out of a jsonb value, or null when it is not a number.
function numberOf(value: unknown): number | null {
  if (typeof value !== 'number') return null

  return Number.isFinite(value) ? value : null
}
