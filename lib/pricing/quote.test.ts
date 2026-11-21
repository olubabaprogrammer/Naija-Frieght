// Tests for the quote helper: the quote of a load on a trip and the way the
// quotes are attached to the matches of the engine.

import { describe, expect, it } from 'vitest'
import { findMatches, type MatchTrip } from '@/lib/matching/engine'
import { attachQuotes, quoteForLoad } from '@/lib/pricing/quote'

const load = {
  id: 'load-1',
  load_type_id: 'fresh_produce',
  weight_kg: 1200,
  origin: 'Lagos',
  destination: 'Kano',
  deadline: null,
}

function trip(overrides: Partial<MatchTrip> = {}): MatchTrip {
  return {
    id: 'trip-1',
    truck_id: 'truck-1',
    origin: 'Lagos',
    destination: 'Kano',
    via_states: [],
    departs_at: '2027-01-07T08:00:00.000Z',
    remaining_capacity_kg: 8000,
    truck_load_type_ids: ['fresh_produce'],
    accepted_load_type_ids: [],
    ...overrides,
  }
}

describe('quoteForLoad', () => {
  it('works out the share of a load that travels the whole route', () => {
    const result = quoteForLoad(
      load,
      trip({ full_truck_price: 100000, truck_capacity_kg: 10000 }),
    )

    expect(result).not.toBeNull()
    expect(result!.quote.quote).toBe(12000)
    expect(result!.breakdown.method).toBe('cost_share')
    expect(result!.breakdown.quote).toBe(12000)
    expect(result!.breakdown.load_weight_kg).toBe(1200)
  })

  it('charges less for a load that travels only part of the route', () => {
    const direct = quoteForLoad(
      load,
      trip({ full_truck_price: 100000, truck_capacity_kg: 10000 }),
    )

    const passThrough = quoteForLoad(
      load,
      trip({
        origin: 'Ibadan',
        destination: 'Jos',
        via_states: ['Lagos', 'Kano'],
        full_truck_price: 100000,
        truck_capacity_kg: 10000,
      }),
    )

    expect(passThrough).not.toBeNull()
    expect(passThrough!.quote.quote).toBeLessThan(direct!.quote.quote)
  })

  it('is null when the trip has no full-truck price', () => {
    expect(quoteForLoad(load, trip())).toBeNull()
    expect(
      quoteForLoad(load, trip({ full_truck_price: null, truck_capacity_kg: 10000 })),
    ).toBeNull()
  })

  it('is null when the route of the trip does not cover the load', () => {
    expect(
      quoteForLoad(
        load,
        trip({
          origin: 'Kano',
          destination: 'Lagos',
          full_truck_price: 100000,
          truck_capacity_kg: 10000,
        }),
      ),
    ).toBeNull()
  })
})

describe('attachQuotes', () => {
  it('gives every priced match a quote and leaves the others without one', () => {
    const trips = [
      trip({ id: 'priced', full_truck_price: 100000, truck_capacity_kg: 10000 }),
      trip({ id: 'plain' }),
    ]

    const { matches } = findMatches(load, trips, [])

    const quoted = attachQuotes(matches, load)

    expect(quoted).toHaveLength(2)
    expect(quoted[0].quote?.quote.quote).toBe(12000)
    expect(quoted[1].quote).toBeNull()
  })

  it('does not change the order of the matches', () => {
    const trips = [
      trip({ id: 'priced', full_truck_price: 100000, truck_capacity_kg: 10000 }),
      trip({ id: 'plain' }),
    ]

    const { matches } = findMatches(load, trips, [])

    const quoted = attachQuotes(matches, load)

    expect(quoted.map((match) => match.trip.id)).toEqual(
      matches.map((match) => match.trip.id),
    )
  })
})
