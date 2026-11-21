// The price rule of the marketplace: use the system quote when the route is
// covered and the trip has a full-truck price, otherwise require a typed price
// that is more than zero and never above the full-truck price.

import { formatNaira } from '@/lib/format'
import type { PriceBreakdown } from '@/lib/pricing/breakdown'
import {
  quoteForLoad,
  type MatchQuote,
  type QuoteLoad,
  type QuoteTrip,
} from '@/lib/pricing/quote'

export type ResolvedPrice = {
  ok: true
  price: number
  source: 'quote' | 'typed'
  quote: MatchQuote | null
  breakdown: PriceBreakdown | null
}

export type PriceError = {
  ok: false
  error: string
}

export function resolveMarketplacePrice(input: {
  load: QuoteLoad
  trip: QuoteTrip
  // The price the person typed. It is ignored when a system quote exists.
  typedPrice?: number | null
}): ResolvedPrice | PriceError {
  const quote = safeQuote(input.load, input.trip)

  if (quote) {
    return {
      ok: true,
      price: quote.quote.quote,
      source: 'quote',
      quote,
      breakdown: quote.breakdown,
    }
  }

  const typed = input.typedPrice
  const cap =
    input.trip.full_truck_price === null ||
    input.trip.full_truck_price === undefined
      ? null
      : input.trip.full_truck_price

  if (typed === null || typed === undefined || !Number.isFinite(typed) || typed <= 0) {
    return {
      ok: false,
      error: 'Enter a price for this trip in naira. It must be more than zero.',
    }
  }

  if (cap !== null && typed > cap) {
    return {
      ok: false,
      error: `The price cannot be more than the full-truck price of ${formatNaira(cap)}.`,
    }
  }

  return {
    ok: true,
    price: typed,
    source: 'typed',
    quote: null,
    breakdown: null,
  }
}

// The quote of the load on the trip, or null when there is none. A load that
// is heavier than the whole truck has no quote, and neither has a trip
// without a full-truck price or a route that does not cover the load.
function safeQuote(load: QuoteLoad, trip: QuoteTrip): MatchQuote | null {
  const capacity = trip.truck_capacity_kg

  if (
    capacity === null ||
    capacity === undefined ||
    capacity <= 0 ||
    load.weight_kg > capacity
  ) {
    return null
  }

  return quoteForLoad(load, trip)
}
