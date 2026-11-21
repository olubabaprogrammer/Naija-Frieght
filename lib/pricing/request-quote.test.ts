// Tests for the system quote of a farmer request row: the quote needs both
// the full-truck price and the truck capacity.

import { describe, expect, it } from 'vitest'
import { quoteForRequest } from '@/lib/pricing/request-quote'

const request = {
  weight_kg: 1200,
  load_origin: 'Lagos',
  load_destination: 'Kano',
  trip_origin: 'Lagos',
  trip_destination: 'Kano',
  trip_via_states: [],
  trip_full_truck_price: 100000,
  trip_truck_capacity_kg: 10000,
}

describe('quoteForRequest', () => {
  it('works out the system quote from the request row', () => {
    const result = quoteForRequest(request)

    expect(result).not.toBeNull()
    expect(result!.quote.quote).toBe(12000)
    expect(result!.breakdown.quote).toBe(12000)
  })

  it('has no quote when the truck capacity was not loaded', () => {
    expect(
      quoteForRequest({ ...request, trip_truck_capacity_kg: null }),
    ).toBeNull()
  })

  it('has no quote when the trip has no full-truck price', () => {
    expect(
      quoteForRequest({ ...request, trip_full_truck_price: null }),
    ).toBeNull()
    expect(
      quoteForRequest({ ...request, trip_full_truck_price: 0 }),
    ).toBeNull()
  })

  it('has no quote when the route does not cover the load', () => {
    expect(
      quoteForRequest({
        ...request,
        trip_origin: 'Kano',
        trip_destination: 'Lagos',
      }),
    ).toBeNull()
  })
})
