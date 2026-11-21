// Tests for the table of the state capitals: every state of Nigeria has a coordinate and it is inside the country.

import { describe, expect, it } from 'vitest'
import { NIGERIAN_STATES } from '@/lib/constants'
import {
  CITY_ALIASES,
  coordinatesFor,
  isInsideNigeria,
  STATE_COORDINATES,
} from '@/lib/geo/state-coordinates'

describe('the coordinates of the state capitals', () => {
  it('has a coordinate for every state and the Federal Capital Territory', () => {
    const missing = NIGERIAN_STATES.filter(
      (state) => !STATE_COORDINATES[state],
    )

    expect(missing).toEqual([])
  })

  it('gives every state coordinates that are inside Nigeria', () => {
    const outside = NIGERIAN_STATES.filter(
      (state) => !isInsideNigeria(STATE_COORDINATES[state]),
    )

    expect(outside).toEqual([])
  })

  it('has 36 states and the Federal Capital Territory', () => {
    expect(NIGERIAN_STATES).toHaveLength(37)
    expect(NIGERIAN_STATES).toContain('FCT - Abuja')
  })

  it('knows a place by its name and by the city it stands for', () => {
    expect(coordinatesFor('Lagos')).toEqual({ lat: 6.5244, lon: 3.3792 })
    expect(coordinatesFor('FCT - Abuja')).toEqual({ lat: 9.0765, lon: 7.3986 })
    expect(coordinatesFor('Abuja')).toEqual(coordinatesFor('FCT - Abuja'))
    expect(coordinatesFor('Ibadan')).toEqual(coordinatesFor('Oyo'))
    expect(coordinatesFor('Jos')).toEqual(coordinatesFor('Plateau'))
  })

  it('has no coordinate for a place it does not know', () => {
    expect(coordinatesFor('Nowhere')).toBeNull()
    expect(coordinatesFor('')).toBeNull()
    expect(coordinatesFor(null)).toBeNull()
    expect(coordinatesFor(undefined)).toBeNull()
  })

  it('points every alias at a state that has a coordinate', () => {
    for (const [city, state] of Object.entries(CITY_ALIASES)) {
      expect(coordinatesFor(city)).toEqual(STATE_COORDINATES[state])
    }
  })
})
