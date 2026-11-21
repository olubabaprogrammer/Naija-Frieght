// The plan of the demo: the checks the engine makes about every trip and the
// order they are shown in. The plan is pure, so the demo can walk through it
// one step at a time.

import {
  explainTrip,
  findMatches,
  type CompatibilityPair,
  type MatchCheck,
  type MatchLoad,
  type MatchResult,
  type MatchTrip,
  type RejectionReason,
} from '@/lib/matching/engine'

// One step of the demonstration: a single check of a single trip, or the
// verdict on that trip.
export type DemoAction =
  | { kind: 'check'; tripIndex: number; checkIndex: number }
  | {
      kind: 'verdict'
      tripIndex: number
      rejected: boolean
      reason: string | null
    }

export type DemoPlan = {
  actions: DemoAction[]
  checks: MatchCheck[][]
  matches: MatchResult[]
  rejected: RejectionReason[]
}

// Builds the plan for one load: every trip is examined, check by check, and
// the trip stops at the first check that fails, the same way the engine
// rejects it.
export function buildPlan(
  load: MatchLoad,
  trips: MatchTrip[],
  compatibility: CompatibilityPair[],
): DemoPlan {
  const checks = trips.map((trip) => explainTrip(load, trip, compatibility))
  const actions: DemoAction[] = []

  checks.forEach((tripChecks, tripIndex) => {
    const failure = tripChecks.findIndex((check) => !check.passed)
    const shown = failure === -1 ? tripChecks.length : failure + 1

    for (let checkIndex = 0; checkIndex < shown; checkIndex += 1) {
      actions.push({ kind: 'check', tripIndex, checkIndex })
    }

    actions.push({
      kind: 'verdict',
      tripIndex,
      rejected: failure !== -1,
      reason: failure === -1 ? null : tripChecks[failure].detail,
    })
  })

  const { matches, rejected } = findMatches(load, trips, compatibility)

  return { actions, checks, matches, rejected }
}

export type TripProgress = {
  checksShown: number
  verdict: DemoAction | null
}

// How far the demonstration has come with one trip.
export function tripProgress(
  plan: DemoPlan,
  applied: number,
  tripIndex: number,
): TripProgress {
  let checksShown = 0
  let verdict: DemoAction | null = null

  for (const action of plan.actions.slice(0, applied)) {
    if (action.tripIndex !== tripIndex) continue

    if (action.kind === 'check') {
      checksShown += 1
    } else {
      verdict = action
    }
  }

  return { checksShown, verdict }
}
