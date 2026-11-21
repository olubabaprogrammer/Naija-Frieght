// Pure adapters between the marketplace rows and the shapes the matching
// engine and the pricing module use.

import type { MatchLoad, MatchTrip } from '@/lib/matching/engine'
import type { Load } from '@/lib/queries/loads'
import type { BoardLoad, BoardTrip } from '@/lib/queries/marketplace'

export function tripToMatchTrip(trip: BoardTrip): MatchTrip {
  return {
    id: trip.id,
    // The truck id is not exposed by the board and the engine does not use it.
    truck_id: '',
    origin: trip.origin,
    destination: trip.destination,
    via_states: trip.via_states,
    departs_at: trip.departs_at,
    remaining_capacity_kg: trip.remaining_capacity_kg,
    truck_load_type_ids: trip.truck_load_type_ids,
    accepted_load_type_ids: trip.accepted_load_type_ids,
    full_truck_price: trip.full_truck_price,
    truck_capacity_kg: trip.truck_capacity_kg,
    accepted_load_count: trip.accepted_load_count,
  }
}

export function boardLoadToMatchLoad(load: BoardLoad): MatchLoad {
  return {
    id: load.id,
    load_type_id: load.load_type_id,
    weight_kg: load.weight_kg,
    origin: load.origin,
    destination: load.destination,
    deadline: load.deadline,
  }
}

export function farmerLoadToMatchLoad(load: Load): MatchLoad {
  return {
    id: load.id,
    load_type_id: load.load_type_id,
    weight_kg: load.weight_kg,
    origin: load.origin,
    destination: load.destination,
    deadline: load.deadline,
  }
}
