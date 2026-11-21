// Tests for the demo sample data: the demo must keep showing the same
// matches and the same reasons, even when the engine changes.

import { describe, expect, it } from 'vitest'
import { buildDemoData } from './sample-data'
import { explainTrip, findMatches } from '@/lib/matching/engine'
import { quoteForLoad } from '@/lib/pricing/quote'

const now = new Date('2027-01-05T08:00:00.000Z')

const data = buildDemoData(now)

describe('buildDemoData', () => {
  it('is the same every time it is built', () => {
    expect(buildDemoData(now)).toEqual(data)
  })

  it('computes every date from the moment the demo starts', () => {
    expect(data.load.deadline).toBe('2027-01-11T18:00:00.000Z')
    expect(data.trips[0].departs_at).toBe('2027-01-07T08:00:00.000Z')
    expect(data.trips[5].departs_at).toBe('2027-01-14T08:00:00.000Z')
  })

  it('has seven trips and one owner trip', () => {
    expect(data.trips).toHaveLength(7)
    expect(data.ownerTrip.id).toBe('demo-owner-trip')
  })
})

describe('the sample load of the farmer', () => {
  const { matches, rejected } = findMatches(data.load, data.trips, data.compatibility)

  it('matches exactly the two trucks that can carry the load', () => {
    expect(matches.map((match) => match.trip.id)).toEqual([
      'demo-trip-direct',
      'demo-trip-via',
    ])
  })

  it('ranks the direct route above the pass-through trip', () => {
    expect(matches[0].exact_route).toBe(true)
    expect(matches[1].exact_route).toBe(false)
    expect(matches[1].why).toContain('Passes through Lagos')
  })

  it('rejects the other five trucks with the right reason', () => {
    const reasons = Object.fromEntries(
      rejected.map((entry) => [entry.trip.id, entry.reason]),
    )

    expect(Object.keys(reasons)).toEqual([
      'demo-trip-wrong-type',
      'demo-trip-small',
      'demo-trip-backwards',
      'demo-trip-late',
      'demo-trip-livestock',
    ])

    expect(reasons['demo-trip-wrong-type']).toContain('not set up to carry')
    expect(reasons['demo-trip-small']).toContain('800 kg of space left')
    expect(reasons['demo-trip-backwards']).toContain('travels the wrong way')
    expect(reasons['demo-trip-late']).toContain('after the deadline')
    expect(reasons['demo-trip-livestock']).toContain('cannot travel with')
  })

  it('fails every rejected truck on the check the demo tells the story of', () => {
    const failed = rejected.map((entry) => {
      const checks = explainTrip(data.load, entry.trip, data.compatibility)
      return checks.find((check) => !check.passed)?.key
    })

    expect(failed).toEqual(['load_type', 'capacity', 'route', 'deadline', 'mixing'])
  })
})

describe('the sample trip of the truck owner', () => {
  it('fits exactly one of the five loads', () => {
    const fitted = data.ownerLoads.filter((load) => {
      const { matches } = findMatches(load, [data.ownerTrip], data.compatibility)
      return matches.length === 1
    })

    expect(fitted.map((load) => load.id)).toEqual(['demo-owner-load-produce'])
  })

  it('gives the loads that do not fit a reason', () => {
    const reasons = data.ownerLoads
      .map((load) => {
        const { rejected } = findMatches(load, [data.ownerTrip], data.compatibility)
        return rejected[0]?.reason ?? null
      })
      .filter((reason): reason is string => reason !== null)

    expect(reasons).toHaveLength(4)
    expect(reasons[0]).toContain('not set up to carry')
    expect(reasons[1]).toContain('5,000 kg of space left')
    expect(reasons[2]).toContain('does not go to Jos')
    expect(reasons[3]).toContain('after the deadline')
  })

  it('scores the load that fits', () => {
    const { matches } = findMatches(
      data.ownerLoads[0],
      [data.ownerTrip],
      data.compatibility,
    )

    expect(matches[0].score).toBeGreaterThan(0)
    expect(matches[0].fill_ratio).toBeCloseTo(0.3)
  })
})

describe('the cost sharing of the demo', () => {
  it('gives every sample trip a full-truck price and a capacity', () => {
    for (const trip of [...data.trips, data.ownerTrip]) {
      expect(trip.full_truck_price).toBeGreaterThan(0)
      expect(trip.truck_capacity_kg).toBeGreaterThan(0)
    }
  })

  it('works out the share of the load of the farmer', () => {
    const direct = data.trips[0]
    const quote = quoteForLoad(data.load, direct)

    expect(quote).not.toBeNull()
    expect(quote!.quote.quote).toBe(18000)
    expect(quote!.breakdown.method).toBe('cost_share')
  })

  it('books the co-loads on the best truck and gives them their share', () => {
    const direct = data.trips[0]

    const bookedKg = data.coLoads.reduce((sum, coLoad) => sum + coLoad.weight_kg, 0)

    expect(bookedKg).toBe(
      (direct.truck_capacity_kg ?? 0) - direct.remaining_capacity_kg,
    )

    const total = data.coLoads.reduce((sum, coLoad) => sum + coLoad.price, 0)

    expect(total).toBe(75000)
    expect(total).toBeLessThan(direct.full_truck_price ?? 0)
  })

  it('gives the trip of the truck owner a co-load as well', () => {
    expect(data.ownerCoLoads).toHaveLength(1)
    expect(data.ownerCoLoads[0].price).toBe(20000)
  })
})
