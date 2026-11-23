import { describe, expect, it } from 'vitest'
import {
  DUPLICATE_TRIP_WINDOW_MINUTES,
  findNearDuplicate,
  isSameRoute,
  isWithinDuplicateWindow,
  type TripRoute,
} from './duplicates'

function trip(overrides: Partial<TripRoute> = {}): TripRoute {
  return {
    truck_id: 'truck-1',
    origin: 'Lagos',
    destination: 'Kano',
    via_states: ['Oyo', 'Kaduna'],
    departs_at: '2026-12-01T10:00:00.000Z',
    ...overrides,
  }
}

describe('isSameRoute', () => {
  it('matches the same truck and route', () => {
    expect(isSameRoute(trip(), trip())).toBe(true)
  })

  it('ignores the order of the via states', () => {
    expect(
      isSameRoute(trip(), trip({ via_states: ['Kaduna', 'Oyo'] })),
    ).toBe(true)
  })

  it('rejects another truck, origin, destination or via states', () => {
    expect(isSameRoute(trip(), trip({ truck_id: 'truck-2' }))).toBe(false)
    expect(isSameRoute(trip(), trip({ origin: 'Abuja' }))).toBe(false)
    expect(isSameRoute(trip(), trip({ destination: 'Kaduna' }))).toBe(false)
    expect(isSameRoute(trip(), trip({ via_states: ['Oyo'] }))).toBe(false)
  })
})

describe('isWithinDuplicateWindow', () => {
  it('accepts exactly one hour apart and anything closer', () => {
    const oneHour = DUPLICATE_TRIP_WINDOW_MINUTES * 60 * 1000

    expect(
      isWithinDuplicateWindow(
        trip(),
        trip({ departs_at: '2026-12-01T11:00:00.000Z' }),
      ),
    ).toBe(true)
    expect(
      isWithinDuplicateWindow(
        trip(),
        trip({ departs_at: new Date(new Date(trip().departs_at).getTime() + oneHour - 1).toISOString() }),
      ),
    ).toBe(true)
  })

  it('rejects a departure more than one hour away', () => {
    expect(
      isWithinDuplicateWindow(
        trip(),
        trip({ departs_at: '2026-12-01T11:00:00.001Z' }),
      ),
    ).toBe(false)
  })

  it('accepts Date objects as well as ISO strings', () => {
    expect(
      isWithinDuplicateWindow(
        trip(),
        trip({ departs_at: new Date('2026-12-01T10:30:00.000Z') }),
      ),
    ).toBe(true)
  })
})

describe('findNearDuplicate', () => {
  it('returns the first near duplicate on the same route', () => {
    const existing = [
      trip({ truck_id: 'truck-2' }),
      trip({ departs_at: '2026-12-01T10:30:00.000Z' }),
    ]

    expect(findNearDuplicate(trip(), existing)).toBe(existing[1])
  })

  it('returns null when the route differs or the time is far away', () => {
    expect(
      findNearDuplicate(trip(), [trip({ origin: 'Abuja' })]),
    ).toBeNull()
    expect(
      findNearDuplicate(trip(), [trip({ departs_at: '2026-12-01T12:00:00.000Z' })]),
    ).toBeNull()
  })
})
