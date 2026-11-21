// The system quote of one request row, from the safe trip fields the Requests
// page reads. Pure: the caller passes the numbers in.

import { quoteForLoad, type MatchQuote } from './quote'

export type RequestQuoteInput = {
  weight_kg: number
  load_origin: string
  load_destination: string
  trip_origin: string
  trip_destination: string
  trip_via_states: string[]
  trip_full_truck_price: number | null
  trip_truck_capacity_kg: number | null
}

// The quote of a request, or null when the trip has no full-truck price or no
// known capacity. The capacity is what the farmer Requests query used to
// forget, which silently hid every system quote.
export function quoteForRequest(request: RequestQuoteInput): MatchQuote | null {
  return quoteForLoad(
    {
      weight_kg: request.weight_kg,
      origin: request.load_origin,
      destination: request.load_destination,
    },
    {
      origin: request.trip_origin,
      destination: request.trip_destination,
      via_states: request.trip_via_states,
      full_truck_price: request.trip_full_truck_price,
      truck_capacity_kg: request.trip_truck_capacity_kg,
    },
  )
}
