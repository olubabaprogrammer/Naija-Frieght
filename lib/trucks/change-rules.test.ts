// Unit tests for the truck change rules.

import { describe, expect, it } from 'vitest'
import {
  DELETE_IN_PROGRESS_REASON,
  DELETE_OPEN_TRIPS_REASON,
  SHIPMENT_IN_PROGRESS_REASON,
  capacityChangeReason,
  evaluateTruckChanges,
  isUpcomingTrip,
  lockedLoadTypeIds,
  maximumBookedKg,
} from './change-rules'
import type { TruckTrip } from './change-rules'

const now = new Date('2026-01-01T00:00:00.000Z')

const upcomingOpen: TruckTrip = {
  id: 'trip-open',
  status: 'open',
  departs_at: '2026-02-01T00:00:00.000Z',
  booked_kg: 3000,
  booked_load_type_ids: ['fresh_produce'],
}

const upcomingFull: TruckTrip = {
  id: 'trip-full',
  status: 'full',
  departs_at: '2026-03-01T00:00:00.000Z',
  booked_kg: 6000,
  booked_load_type_ids: ['dry_grains'],
}

const pastOpen: TruckTrip = {
  id: 'trip-past',
  status: 'open',
  departs_at: '2025-12-01T00:00:00.000Z',
  booked_kg: 9000,
  booked_load_type_ids: ['livestock'],
}

const truck = {
  capacity_kg: 10000,
  load_type_ids: ['fresh_produce', 'dry_grains', 'livestock'],
}

describe('isUpcomingTrip', () => {
  it('counts open and full future trips only', () => {
    expect(isUpcomingTrip(upcomingOpen, now)).toBe(true)
    expect(isUpcomingTrip(upcomingFull, now)).toBe(true)
    expect(isUpcomingTrip(pastOpen, now)).toBe(false)
    expect(
      isUpcomingTrip({ ...upcomingOpen, status: 'cancelled' }, now),
    ).toBe(false)
    expect(
      isUpcomingTrip({ ...upcomingOpen, status: 'completed' }, now),
    ).toBe(false)
  })
})

describe('maximumBookedKg and lockedLoadTypeIds', () => {
  const trips = [upcomingOpen, upcomingFull, pastOpen]

  it('uses the largest booked quantity on an upcoming trip', () => {
    expect(maximumBookedKg(trips, now)).toBe(6000)
  })

  it('ignores a past trip', () => {
    expect(maximumBookedKg([pastOpen], now)).toBe(0)
  })

  it('locks the load types of the upcoming trips only', () => {
    expect(lockedLoadTypeIds(trips, now)).toEqual(['dry_grains', 'fresh_produce'])
  })
})

describe('evaluateTruckChanges', () => {
  it('allows everything when there is no shipment and no trip', () => {
    const rules = evaluateTruckChanges({
      truck,
      trips: [],
      shipmentInProgress: false,
      now,
    })

    expect(rules.plate).toEqual({ allowed: true, reason: null })
    expect(rules.capacity).toEqual({ allowed: true, reason: null })
    expect(rules.loadTypes).toEqual({ allowed: true, reason: null })
    expect(rules.delete).toEqual({ allowed: true, reason: null })
    expect(rules.minimumCapacityKg).toBe(0)
    expect(rules.lockedLoadTypeIds).toEqual([])
  })

  it('blocks plate, capacity and load types while a shipment is in progress', () => {
    const rules = evaluateTruckChanges({
      truck,
      trips: [upcomingOpen],
      shipmentInProgress: true,
      now,
    })

    expect(rules.plate).toEqual({
      allowed: false,
      reason: SHIPMENT_IN_PROGRESS_REASON,
    })
    expect(rules.capacity.allowed).toBe(false)
    expect(rules.loadTypes.allowed).toBe(false)
    expect(rules.delete).toEqual({
      allowed: false,
      reason: DELETE_IN_PROGRESS_REASON,
    })
  })

  it('reports the minimum capacity from the upcoming bookings', () => {
    const rules = evaluateTruckChanges({
      truck,
      trips: [upcomingOpen, upcomingFull, pastOpen],
      shipmentInProgress: false,
      now,
    })

    expect(rules.capacity.allowed).toBe(true)
    expect(rules.minimumCapacityKg).toBe(6000)
    expect(rules.capacity.reason).toContain('6,000')
    expect(rules.lockedLoadTypeIds).toEqual(['dry_grains', 'fresh_produce'])
    expect(rules.loadTypes.allowed).toBe(true)
    expect(rules.loadTypes.reason).toContain('cannot be removed')
  })

  it('blocks deleting a truck with open trips', () => {
    const rules = evaluateTruckChanges({
      truck,
      trips: [upcomingOpen],
      shipmentInProgress: false,
      now,
    })

    expect(rules.delete).toEqual({
      allowed: false,
      reason: DELETE_OPEN_TRIPS_REASON,
    })
  })

  it('allows deleting a truck whose trips are only full and completed', () => {
    const rules = evaluateTruckChanges({
      truck,
      trips: [{ ...upcomingFull, status: 'completed' }],
      shipmentInProgress: false,
      now,
    })

    expect(rules.delete.allowed).toBe(true)
  })
})

describe('capacityChangeReason', () => {
  it('accepts a capacity at or above the minimum', () => {
    expect(
      capacityChangeReason({
        newCapacityKg: 6000,
        minimumCapacityKg: 6000,
        shipmentInProgress: false,
      }),
    ).toBeNull()
  })

  it('rejects a capacity below the minimum', () => {
    expect(
      capacityChangeReason({
        newCapacityKg: 5999,
        minimumCapacityKg: 6000,
        shipmentInProgress: false,
      }),
    ).toContain('6,000')
  })

  it('rejects any capacity change while a shipment is in progress', () => {
    expect(
      capacityChangeReason({
        newCapacityKg: 8000,
        minimumCapacityKg: 0,
        shipmentInProgress: true,
      }),
    ).toBe(SHIPMENT_IN_PROGRESS_REASON)
  })
})
