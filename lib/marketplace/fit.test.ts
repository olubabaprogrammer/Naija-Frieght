// Unit tests for the marketplace fit badges, the verdict and the system quote.

import { describe, expect, it } from 'vitest'
import type { CompatibilityPair, MatchLoad, MatchTrip } from '@/lib/matching/engine'
import { buildFit } from './fit'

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
    full_truck_price: 100000,
    truck_capacity_kg: 5000,
    ...overrides,
  }
}

function badge(fit: ReturnType<typeof buildFit>, key: string) {
  return fit.badges.find((entry) => entry.key === key)
}

describe('buildFit', () => {
  it('says Good fit and quotes the share when everything lines up', () => {
    const fit = buildFit(load, makeTrip(), compatibility)

    expect(fit.verdict).toBe('Good fit')
    expect(fit.badges).toHaveLength(5)
    expect(fit.badges.every((entry) => entry.passed)).toBe(true)
    expect(fit.badges.map((entry) => entry.label)).toEqual([
      'Load type',
      'Capacity',
      'Route',
      'Deadline',
      'Mixing',
    ])
    expect(fit.reasons[0]).toContain('Everything lines up')
    expect(fit.hasSystemQuote).toBe(true)
    expect(fit.quote?.quote.quote).toBeGreaterThan(0)
  })

  it('is a Mismatch when the truck does not carry the load type', () => {
    const fit = buildFit(
      load,
      makeTrip({ truck_load_type_ids: ['livestock'] }),
      compatibility,
    )

    expect(fit.verdict).toBe('Mismatch')
    expect(fit.blocking).toEqual(['load_type'])
    expect(badge(fit, 'load_type')?.passed).toBe(false)
    expect(fit.reasons[0]).toContain('not set up to carry')
  })

  it('is a Mismatch when there is not enough space left', () => {
    const fit = buildFit(
      load,
      makeTrip({ remaining_capacity_kg: 500 }),
      compatibility,
    )

    expect(fit.verdict).toBe('Mismatch')
    expect(fit.blocking).toEqual(['capacity'])
    expect(badge(fit, 'capacity')?.passed).toBe(false)
  })

  it('is a Partial fit when the route does not cover the load', () => {
    const fit = buildFit(
      load,
      makeTrip({ origin: 'Ibadan', destination: 'Kaduna' }),
      compatibility,
    )

    expect(fit.verdict).toBe('Partial fit')
    expect(fit.warnings).toEqual(['route'])
    expect(badge(fit, 'route')?.passed).toBe(false)
    expect(fit.hasSystemQuote).toBe(false)
  })

  it('is a Partial fit when the truck leaves after the deadline', () => {
    const fit = buildFit(
      load,
      makeTrip({ departs_at: '2027-02-20T08:00:00.000Z' }),
      compatibility,
    )

    expect(fit.verdict).toBe('Partial fit')
    expect(fit.warnings).toEqual(['deadline'])
    expect(badge(fit, 'deadline')?.passed).toBe(false)
  })

  it('is a Partial fit when the load cannot mix with what is booked', () => {
    const fit = buildFit(
      load,
      makeTrip({ accepted_load_type_ids: ['livestock'] }),
      compatibility,
    )

    expect(fit.verdict).toBe('Partial fit')
    expect(fit.warnings).toEqual(['mixing'])
    expect(badge(fit, 'mixing')?.passed).toBe(false)
  })

  it('passes the route when the trip goes through the load in order', () => {
    const fit = buildFit(
      load,
      makeTrip({
        origin: 'Ibadan',
        destination: 'Jos',
        via_states: ['Lagos', 'Kaduna'],
      }),
      compatibility,
    )

    expect(fit.verdict).toBe('Good fit')
    expect(badge(fit, 'route')?.passed).toBe(true)
    expect(fit.hasSystemQuote).toBe(true)
  })

  it('has no system quote when the trip has no full-truck price', () => {
    const fit = buildFit(
      load,
      makeTrip({ full_truck_price: null }),
      compatibility,
    )

    expect(fit.verdict).toBe('Good fit')
    expect(fit.hasSystemQuote).toBe(false)
    expect(fit.quote).toBeNull()
  })

  it('has no system quote when the load is heavier than the whole truck', () => {
    const heavyLoad: MatchLoad = { ...load, weight_kg: 6000 }
    const fit = buildFit(
      heavyLoad,
      makeTrip({ truck_capacity_kg: 5000, remaining_capacity_kg: 5000 }),
      compatibility,
    )

    expect(fit.verdict).toBe('Mismatch')
    expect(fit.blocking).toContain('capacity')
    expect(fit.hasSystemQuote).toBe(false)
  })
})
