// Tests for the route of a shipment: the order of the points and the place the truck is at for every stage.

import { describe, expect, it } from 'vitest'
import {
  buildRoute,
  midpointOf,
  positionForStage,
  routeDistanceKm,
} from '@/lib/geo/route'

const LAGOS = { lat: 6.5244, lon: 3.3792 }
const KADUNA = { lat: 10.5222, lon: 7.4383 }
const KANO = { lat: 12.0022, lon: 8.592 }

describe('the route of a shipment', () => {
  it('puts the origin first, the states it passes through in the middle and the destination last', () => {
    const points = buildRoute('Lagos', ['Ogun', 'Kaduna'], 'Kano')

    expect(points.map((point) => point.place)).toEqual([
      'Lagos',
      'Ogun',
      'Kaduna',
      'Kano',
    ])
    expect(points.map((point) => point.kind)).toEqual([
      'origin',
      'via',
      'via',
      'destination',
    ])
  })

  it('builds a route with no states to pass through', () => {
    const points = buildRoute('Lagos', [], 'Kano')

    expect(points).toHaveLength(2)
    expect(points[0].place).toBe('Lagos')
    expect(points[1].place).toBe('Kano')
  })

  it('leaves out a place it has no coordinate for', () => {
    const points = buildRoute('Lagos', ['Nowhere'], 'Kano')

    expect(points.map((point) => point.place)).toEqual(['Lagos', 'Kano'])
  })

  it('shows the truck at the origin when the load is picked up', () => {
    const points = buildRoute('Lagos', ['Kaduna'], 'Kano')

    expect(positionForStage(points, 'picked_up')).toEqual(LAGOS)
  })

  it('shows the truck at the origin before the journey starts', () => {
    const points = buildRoute('Lagos', ['Kaduna'], 'Kano')

    expect(positionForStage(points, null)).toEqual(LAGOS)
  })

  it('shows the truck in the middle of the route while it is on the road', () => {
    const points = buildRoute('Lagos', ['Kaduna'], 'Kano')
    const position = positionForStage(points, 'in_transit')

    expect(position).not.toBeNull()

    const middle = midpointOf(points)

    expect(position?.lat).toBeCloseTo(middle?.lat ?? 0, 6)
    expect(position?.lon).toBeCloseTo(middle?.lon ?? 0, 6)
  })

  it('puts the middle of the route on the line between the two ends', () => {
    const points = buildRoute('Lagos', [], 'Kano')
    const middle = midpointOf(points)

    expect(middle?.lat).toBeCloseTo((LAGOS.lat + KANO.lat) / 2, 6)
    expect(middle?.lon).toBeCloseTo((LAGOS.lon + KANO.lon) / 2, 6)
  })

  it('shows the truck at the destination when it has arrived or been delivered', () => {
    const points = buildRoute('Lagos', ['Kaduna'], 'Kano')

    expect(positionForStage(points, 'arrived')).toEqual(KANO)
    expect(positionForStage(points, 'delivered')).toEqual(KANO)
  })

  it('keeps the truck on the road when the shipment is disputed', () => {
    const points = buildRoute('Lagos', ['Kaduna'], 'Kano')
    const position = positionForStage(points, 'disputed')
    const middle = midpointOf(points)

    expect(position?.lat).toBeCloseTo(middle?.lat ?? 0, 6)
  })

  it('has no position when there is no route at all', () => {
    expect(positionForStage([], 'in_transit')).toBeNull()
    expect(midpointOf([])).toBeNull()
  })

  it('measures the length of the route', () => {
    const points = buildRoute('Lagos', [], 'Kano')

    // Lagos to Kano is about 850 kilometres on the road.
    expect(routeDistanceKm(points)).toBeGreaterThan(800)
    expect(routeDistanceKm(points)).toBeLessThan(950)
  })

  it('is longer when the truck passes through more states', () => {
    const direct = routeDistanceKm(buildRoute('Lagos', [], 'Kano'))
    const detour = routeDistanceKm(buildRoute('Lagos', ['Kaduna'], 'Kano'))

    expect(detour).toBeGreaterThan(direct)
    expect(detour).toBeGreaterThan(routeDistanceKm(buildRoute('Lagos', ['Kano'], 'Kano')))
  })

  it('puts the middle of a route with one point on that point', () => {
    const points = buildRoute('Lagos', [], 'Lagos')

    expect(midpointOf(points)).toEqual(LAGOS)
    expect(positionForStage(points, 'in_transit')).toEqual(LAGOS)
  })
})
