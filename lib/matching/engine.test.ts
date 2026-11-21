// Unit tests for the pure matching engine: rejection reasons, routes and ranking.

import { describe, expect, it } from 'vitest'
import {
  canShareTruck,
  explainTrip,
  findMatches,
  tripRoute,
  type CompatibilityPair,
  type MatchLoad,
  type MatchTrip,
} from './engine'

const compatibility: CompatibilityPair[] = [
  { type_a: 'fresh_produce', type_b: 'dry_grains' },
]

const load: MatchLoad = {
  id: 'load-1',
  load_type_id: 'fresh_produce',
  weight_kg: 1000,
  origin: 'Lagos',
  destination: 'Kaduna',
  deadline: '2027-02-10T00:00:00.000Z',
}

function makeTrip(overrides: Partial<MatchTrip> = {}): MatchTrip {
  return {
    id: 'trip-1',
    truck_id: 'truck-1',
    origin: 'Lagos',
    destination: 'Kaduna',
    via_states: [],
    departs_at: '2027-01-05T08:00:00.000Z',
    remaining_capacity_kg: 5000,
    truck_load_type_ids: ['fresh_produce'],
    accepted_load_type_ids: [],
    ...overrides,
  }
}

describe('findMatches rejections', () => {
  it('rejects a truck that does not carry the load type', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ truck_load_type_ids: ['livestock'] })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('not set up to carry')
  })

  it('rejects a truck without enough remaining capacity', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ remaining_capacity_kg: 500 })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('500 kg of space left')
    expect(rejected[0].reason).toContain('1,000 kg')
  })

  it('rejects a trip that does not pass through the load origin', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ origin: 'Ibadan', destination: 'Kaduna' })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('does not pass through Lagos')
  })

  it('rejects a trip that does not go to the load destination', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ origin: 'Lagos', destination: 'Jos' })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('does not go to Kaduna')
  })

  it('rejects a trip that travels the wrong way (Lagos to Kaduna on a Kaduna to Lagos trip)', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ origin: 'Kaduna', destination: 'Lagos' })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('travels the wrong way')
  })

  it('rejects a trip that departs after the load deadline', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ departs_at: '2027-02-20T08:00:00.000Z' })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('after the deadline')
  })

  it('rejects livestock on a trip that already carries produce', () => {
    const livestockLoad: MatchLoad = { ...load, load_type_id: 'livestock' }

    const { matches, rejected } = findMatches(
      livestockLoad,
      [makeTrip({ truck_load_type_ids: ['livestock'], accepted_load_type_ids: ['fresh_produce'] })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('cannot travel with')
  })

  it('allows produce on a trip that already carries dry grains', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ accepted_load_type_ids: ['dry_grains'] })],
      compatibility,
    )

    expect(matches).toHaveLength(1)
    expect(rejected).toHaveLength(0)
  })

  it('allows the same load type to share a truck', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ accepted_load_type_ids: ['fresh_produce'] })],
      compatibility,
    )

    expect(matches).toHaveLength(1)
    expect(rejected).toHaveLength(0)
  })

  it('does not treat a pending request as booked on the trip', () => {
    // A request that has not been accepted yet does not block the load type,
    // so the farmer can still ask this truck.
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ accepted_load_type_ids: [] })],
      compatibility,
    )

    expect(matches).toHaveLength(1)
    expect(rejected).toHaveLength(0)
  })
})

describe('findMatches routes', () => {
  it('accepts a pass-through route through the via states in travel order', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ origin: 'Ibadan', destination: 'Jos', via_states: ['Lagos', 'Kaduna'] })],
      compatibility,
    )

    expect(rejected).toHaveLength(0)
    expect(matches).toHaveLength(1)
    expect(matches[0].exact_route).toBe(false)
    expect(matches[0].why).toContain('Passes through Lagos')
  })

  it('rejects a via state that is travelled in the wrong order', () => {
    const { matches, rejected } = findMatches(
      load,
      [makeTrip({ origin: 'Ibadan', destination: 'Jos', via_states: ['Kaduna', 'Lagos'] })],
      compatibility,
    )

    expect(matches).toHaveLength(0)
    expect(rejected[0].reason).toContain('travels the wrong way')
  })

  it('builds the trip route from origin, via states and destination', () => {
    expect(
      tripRoute(makeTrip({ origin: 'Ibadan', destination: 'Jos', via_states: ['Lagos', 'Kaduna'] })),
    ).toEqual(['Ibadan', 'Lagos', 'Kaduna', 'Jos'])
  })
})

describe('findMatches ranking', () => {
  it('ranks an exact route match above a pass-through trip', () => {
    const { matches } = findMatches(
      load,
      [
        makeTrip({ id: 'pass-through', origin: 'Ibadan', destination: 'Jos', via_states: ['Lagos', 'Kaduna'] }),
        makeTrip({ id: 'exact' }),
      ],
      compatibility,
    )

    expect(matches.map((match) => match.trip.id)).toEqual(['exact', 'pass-through'])
  })

  it('ranks the fuller truck first when the routes are the same', () => {
    // Fill ratio is the load weight divided by the remaining capacity, so the
    // truck with 1,000 kg of space fills up more of the load.
    const { matches } = findMatches(
      load,
      [
        makeTrip({ id: 'loose-fit', remaining_capacity_kg: 4000 }),
        makeTrip({ id: 'full-fit', remaining_capacity_kg: 1000 }),
      ],
      compatibility,
    )

    expect(matches.map((match) => match.trip.id)).toEqual(['full-fit', 'loose-fit'])
  })

  it('ranks the earlier departure first when route and fill are the same', () => {
    const { matches } = findMatches(
      load,
      [
        makeTrip({ id: 'later', departs_at: '2027-01-09T08:00:00.000Z' }),
        makeTrip({ id: 'earlier', departs_at: '2027-01-02T08:00:00.000Z' }),
      ],
      compatibility,
    )

    expect(matches.map((match) => match.trip.id)).toEqual(['earlier', 'later'])
  })

  it('reports the fill ratio of each accepted match', () => {
    const { matches } = findMatches(
      load,
      [makeTrip({ remaining_capacity_kg: 4000 })],
      compatibility,
    )

    expect(matches[0].fill_ratio).toBeCloseTo(0.25)
  })
})

describe('canShareTruck', () => {
  it('allows the same type', () => {
    expect(canShareTruck('livestock', 'livestock', compatibility)).toBe(true)
  })

  it('allows a listed pair in either order', () => {
    expect(canShareTruck('dry_grains', 'fresh_produce', compatibility)).toBe(true)
    expect(canShareTruck('fresh_produce', 'dry_grains', compatibility)).toBe(true)
  })

  it('refuses a pair that is not listed', () => {
    expect(canShareTruck('livestock', 'fresh_produce', compatibility)).toBe(false)
  })
})

describe('explainTrip', () => {
  it('returns the five checks in the order the engine makes them', () => {
    const checks = explainTrip(load, makeTrip(), compatibility)

    expect(checks.map((check) => check.key)).toEqual([
      'load_type',
      'capacity',
      'route',
      'deadline',
      'mixing',
    ])
    expect(checks.every((check) => check.passed)).toBe(true)
    expect(checks.every((check) => check.detail.length > 0)).toBe(true)
  })

  it('fails the load type check when the truck does not carry the load', () => {
    const checks = explainTrip(load, makeTrip({ truck_load_type_ids: ['livestock'] }), compatibility)

    expect(checks[0].passed).toBe(false)
    expect(checks[0].detail).toContain('not set up to carry')
    expect(checks.slice(1).every((check) => check.passed)).toBe(true)
  })

  it('fails the capacity check when there is not enough room', () => {
    const checks = explainTrip(load, makeTrip({ remaining_capacity_kg: 500 }), compatibility)

    expect(checks[1].passed).toBe(false)
    expect(checks[1].detail).toContain('500 kg of space left')
  })

  it('fails the route check when the trip does not pass through the origin', () => {
    const checks = explainTrip(
      load,
      makeTrip({ origin: 'Ibadan', destination: 'Kaduna' }),
      compatibility,
    )

    expect(checks[2].passed).toBe(false)
    expect(checks[2].detail).toContain('does not pass through Lagos')
  })

  it('fails the route check when the trip does not go to the destination', () => {
    const checks = explainTrip(
      load,
      makeTrip({ origin: 'Lagos', destination: 'Jos' }),
      compatibility,
    )

    expect(checks[2].passed).toBe(false)
    expect(checks[2].detail).toContain('does not go to Kaduna')
  })

  it('fails the route check when the trip travels the wrong way', () => {
    const checks = explainTrip(
      load,
      makeTrip({ origin: 'Kaduna', destination: 'Lagos' }),
      compatibility,
    )

    expect(checks[2].passed).toBe(false)
    expect(checks[2].detail).toContain('travels the wrong way')
  })

  it('fails the deadline check when the truck leaves too late', () => {
    const checks = explainTrip(
      load,
      makeTrip({ departs_at: '2027-02-20T08:00:00.000Z' }),
      compatibility,
    )

    expect(checks[3].passed).toBe(false)
    expect(checks[3].detail).toContain('after the deadline')
  })

  it('fails the mixing check when the truck already carries livestock', () => {
    const checks = explainTrip(
      load,
      makeTrip({ accepted_load_type_ids: ['livestock'] }),
      compatibility,
    )

    expect(checks[4].passed).toBe(false)
    expect(checks[4].detail).toContain('cannot travel with')
  })

  it('gives the same reason as the rejection of findMatches', () => {
    const trip = makeTrip({ remaining_capacity_kg: 500 })

    const { rejected } = findMatches(load, [trip], compatibility)
    const checks = explainTrip(load, trip, compatibility)
    const firstFailure = checks.find((check) => !check.passed)

    expect(rejected[0].reason).toBe(firstFailure?.detail)
  })
})
