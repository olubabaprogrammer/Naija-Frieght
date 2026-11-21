// Tests for the plan of the demo: the order the checks are shown in and the
// way the progress of one trip is read out of it.

import { describe, expect, it } from 'vitest'
import { buildPlan, tripProgress } from './plan'
import { buildDemoData } from './sample-data'

const data = buildDemoData(new Date('2027-01-05T08:00:00.000Z'))

const plan = buildPlan(data.load, data.trips, data.compatibility)

describe('buildPlan', () => {
  it('gives every trip a verdict', () => {
    const verdicts = plan.actions.filter((action) => action.kind === 'verdict')

    expect(verdicts).toHaveLength(data.trips.length)
  })

  it('stops a trip at the first check that fails', () => {
    const tripIndex = data.trips.findIndex(
      (trip) => trip.id === 'demo-trip-livestock',
    )

    const checks = plan.actions.filter(
      (action) => action.kind === 'check' && action.tripIndex === tripIndex,
    )

    // The load type, the capacity, the route and the deadline pass, the
    // mixing check is the one that fails.
    expect(checks).toHaveLength(5)
    expect(checks[4]).toMatchObject({ checkIndex: 4 })
  })

  it('keeps the matches of the engine in the plan', () => {
    expect(plan.matches.map((match) => match.trip.id)).toEqual([
      'demo-trip-direct',
      'demo-trip-via',
    ])
    expect(plan.rejected).toHaveLength(5)
  })
})

describe('tripProgress', () => {
  it('shows nothing before the first action', () => {
    const progress = tripProgress(plan, 0, 0)

    expect(progress.checksShown).toBe(0)
    expect(progress.verdict).toBeNull()
  })

  it('shows the checks that have been made and the verdict', () => {
    const full = tripProgress(plan, plan.actions.length, 0)

    expect(full.checksShown).toBe(5)
    expect(full.verdict).toMatchObject({ kind: 'verdict', rejected: false })
  })
})
