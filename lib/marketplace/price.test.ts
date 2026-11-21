// Unit tests for the marketplace price rule: the system quote first, then a
// typed price that is positive and never above the full-truck price.

import { describe, expect, it } from 'vitest'
import { resolveMarketplacePrice } from './price'

const load = {
  weight_kg: 2000,
  origin: 'Lagos',
  destination: 'Kaduna',
}

const trip = {
  origin: 'Lagos',
  destination: 'Kaduna',
  via_states: [] as string[],
  full_truck_price: 100000,
  truck_capacity_kg: 10000,
}

describe('resolveMarketplacePrice', () => {
  it('uses the system quote when the route is covered and a full-truck price is set', () => {
    const result = resolveMarketplacePrice({
      load,
      trip,
      typedPrice: 1,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.source).toBe('quote')
    expect(result.price).toBeGreaterThan(0)
    expect(result.price).toBeLessThanOrEqual(100000)
    expect(result.breakdown).not.toBeNull()
  })

  it('requires a typed price when the trip has no full-truck price', () => {
    const result = resolveMarketplacePrice({
      load,
      trip: { ...trip, full_truck_price: null },
      typedPrice: null,
    })

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.error).toContain('Enter a price')
  })

  it('requires a typed price when the route does not cover the load', () => {
    const withPrice = resolveMarketplacePrice({
      load,
      trip: { ...trip, origin: 'Ibadan' },
      typedPrice: null,
    })

    expect(withPrice.ok).toBe(false)

    const withTyped = resolveMarketplacePrice({
      load,
      trip: { ...trip, origin: 'Ibadan' },
      typedPrice: 40000,
    })

    expect(withTyped.ok).toBe(true)
    if (!withTyped.ok) return

    expect(withTyped.source).toBe('typed')
    expect(withTyped.price).toBe(40000)
    expect(withTyped.breakdown).toBeNull()
  })

  it('accepts a typed price without a cap when the trip has no full-truck price', () => {
    const result = resolveMarketplacePrice({
      load,
      trip: { ...trip, full_truck_price: null },
      typedPrice: 900000,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.price).toBe(900000)
  })

  it('refuses a typed price above the full-truck price', () => {
    const result = resolveMarketplacePrice({
      load,
      trip: { ...trip, origin: 'Ibadan' },
      typedPrice: 100001,
    })

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.error).toContain('cannot be more than the full-truck price')
  })

  it('accepts a typed price equal to the full-truck price', () => {
    const result = resolveMarketplacePrice({
      load,
      trip: { ...trip, origin: 'Ibadan' },
      typedPrice: 100000,
    })

    expect(result.ok).toBe(true)
  })

  it('refuses a price of zero or below', () => {
    for (const typedPrice of [0, -1]) {
      const result = resolveMarketplacePrice({
        load,
        trip: { ...trip, full_truck_price: null },
        typedPrice,
      })

      expect(result.ok).toBe(false)
    }
  })

  it('has no quote when the load is heavier than the whole truck', () => {
    const result = resolveMarketplacePrice({
      load: { ...load, weight_kg: 20000 },
      trip,
      typedPrice: null,
    })

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.error).toContain('Enter a price')
  })
})
