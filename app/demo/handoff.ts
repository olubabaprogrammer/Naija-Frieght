// The bridge between the two sides of the demo: the load the farmer asked a
// truck owner to carry, and what the truck owner did about it. It lives in
// the demo screen, so switching sides keeps the request alive.

import type { MatchLoad } from '@/lib/matching/engine'

export type DemoHandoffStatus = 'requested' | 'accepted' | 'declined'

export type DemoHandoff = {
  load: MatchLoad
  tripId: string
  status: DemoHandoffStatus
}

// Two loads are the same when the fields the farmer can change are the same.
// The demo uses this to decide whether a request still belongs to the load on
// the screen.
export function sameLoad(a: MatchLoad, b: MatchLoad): boolean {
  return (
    a.load_type_id === b.load_type_id &&
    a.weight_kg === b.weight_kg &&
    a.origin === b.origin &&
    a.destination === b.destination
  )
}
