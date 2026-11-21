// Tests for the fair cost sharing: the share of the full-truck price a load
// pays, the minimum charge, the cap and the distances along the route.

import { describe, expect, it } from 'vitest'
import { buildRoute, routeDistanceKm } from '@/lib/geo/route'
import {
  computeQuote,
  describeQuote,
  distanceAlongRoute,
} from '@/lib/pricing/share'

const route = buildRoute('Lagos', ['Ibadan'], 'Kano')

describe('distanceAlongRoute', () => {
  it('measures the whole route from the origin to the destination', () => {
    const distance = distanceAlongRoute(route, 'Lagos', 'Kano')

    expect(distance).toBeCloseTo(routeDistanceKm(route), 5)
  })

  it('measures only the part of the route a load travels', () => {
    const whole = distanceAlongRoute(route, 'Lagos', 'Kano')
    const part = distanceAlongRoute(route, 'Lagos', 'Ibadan')

    expect(part).not.toBeNull()
    expect(whole).not.toBeNull()
    expect(part!).toBeLessThan(whole!)
  })

  it('is null when the route does not go to the place', () => {
    expect(distanceAlongRoute(route, 'Lagos', 'Jos')).toBeNull()
    expect(distanceAlongRoute(route, 'Jos', 'Kano')).toBeNull()
  })

  it('is null when the load would travel the wrong way', () => {
    expect(distanceAlongRoute(route, 'Kano', 'Lagos')).toBeNull()
  })
})

describe('computeQuote', () => {
  const base = {
    fullTruckPrice: 100000,
    capacityKg: 10000,
    loadWeightKg: 1000,
    routeKm: 900,
    loadKm: 900,
  }

  it('gives a tenth of the price to a tenth of the truck over the whole route', () => {
    const quote = computeQuote(base)

    expect(quote.quote).toBe(10000)
    expect(quote.weightShare).toBeCloseTo(0.1)
    expect(quote.distanceShare).toBeCloseTo(1)
    expect(quote.capacityShare).toBeCloseTo(0.1)
    expect(quote.appliedMinimum).toBe(false)
    expect(quote.cappedAtFullPrice).toBe(false)
  })

  it('doubles the price when the weight doubles', () => {
    const one = computeQuote(base)
    const two = computeQuote({ ...base, loadWeightKg: 2000 })

    expect(two.quote).toBe(one.quote * 2)
  })

  it('costs less for a load that travels only part of the route', () => {
    const full = computeQuote(base)
    const part = computeQuote({ ...base, loadKm: 300 })

    expect(part.quote).toBeLessThan(full.quote)
    expect(part.distanceShare).toBeCloseTo(1 / 3)
  })

  it('gives the whole price to a full truck over the whole route', () => {
    const quote = computeQuote({
      ...base,
      loadWeightKg: 10000,
    })

    expect(quote.quote).toBe(100000)
    expect(quote.cappedAtFullPrice).toBe(false)
  })

  it('rounds the price down to the nearest naira', () => {
    const quote = computeQuote({
      ...base,
      fullTruckPrice: 10000,
      capacityKg: 3,
      loadWeightKg: 1,
    })

    expect(quote.quote).toBe(3333)
  })

  it('never lets the shares of the loads on a truck add up to more than the full price', () => {
    const capacityKg = 5000
    const fullTruckPrice = 100000

    const loads = [1500, 1500, 2000]

    const total = loads.reduce((sum, weightKg) => {
      return (
        sum +
        computeQuote({
          fullTruckPrice,
          capacityKg,
          loadWeightKg: weightKg,
          routeKm: 900,
          loadKm: 900,
        }).quote
      )
    }, 0)

    expect(total).toBeLessThanOrEqual(fullTruckPrice)
    expect(total).toBe(fullTruckPrice)
  })

  it('never lets the shares add up to more than the full price when the shares are rounded', () => {
    const capacityKg = 3000
    const fullTruckPrice = 10000

    const total = [1000, 1000, 1000].reduce((sum, weightKg) => {
      return (
        sum +
        computeQuote({
          fullTruckPrice,
          capacityKg,
          loadWeightKg: weightKg,
          routeKm: 900,
          loadKm: 900,
        }).quote
      )
    }, 0)

    expect(total).toBeLessThanOrEqual(fullTruckPrice)
    expect(total).toBe(9999)
  })

  it('pays the minimum charge for a very small load', () => {
    const quote = computeQuote({ ...base, loadWeightKg: 10 })

    expect(quote.quote).toBe(1000)
    expect(quote.appliedMinimum).toBe(true)
  })

  it('takes the minimum charge that is given', () => {
    const quote = computeQuote({
      ...base,
      loadWeightKg: 10,
      minimumCharge: 5000,
    })

    expect(quote.quote).toBe(5000)
    expect(quote.minimumCharge).toBe(5000)
  })

  it('never goes above the full-truck price', () => {
    const quote = computeQuote({
      ...base,
      fullTruckPrice: 500,
      loadWeightKg: 10000,
    })

    expect(quote.quote).toBe(500)
    expect(quote.cappedAtFullPrice).toBe(true)
  })

  it('refuses values that make no sense', () => {
    expect(() => computeQuote({ ...base, fullTruckPrice: 0 })).toThrow()
    expect(() => computeQuote({ ...base, fullTruckPrice: -1 })).toThrow()
    expect(() => computeQuote({ ...base, capacityKg: 0 })).toThrow()
    expect(() => computeQuote({ ...base, loadWeightKg: 0 })).toThrow()
    expect(() => computeQuote({ ...base, loadWeightKg: 20000 })).toThrow()
    expect(() => computeQuote({ ...base, routeKm: 0 })).toThrow()
    expect(() => computeQuote({ ...base, loadKm: 0 })).toThrow()
    expect(() => computeQuote({ ...base, loadKm: 1000 })).toThrow()
    expect(() => computeQuote({ ...base, minimumCharge: -1 })).toThrow()
  })
})

describe('describeQuote', () => {
  it('reads the quote out in plain English', () => {
    const quote = computeQuote({
      fullTruckPrice: 100000,
      capacityKg: 5000,
      loadWeightKg: 800,
      routeKm: 900,
      loadKm: 340,
    })

    const lines = describeQuote(quote)

    expect(lines[0]).toContain('Your load is 800 of 5,000 kg (16%)')
    expect(lines[1]).toContain('It travels 340 of 900 km (38%)')
    expect(lines[2]).toContain('That is 6% of the truck, so your share is')
  })

  it('says when the minimum charge was used', () => {
    const quote = computeQuote({
      fullTruckPrice: 100000,
      capacityKg: 5000,
      loadWeightKg: 10,
      routeKm: 900,
      loadKm: 900,
    })

    expect(describeQuote(quote).join(' ')).toContain('smallest share')
  })
})
