// Reads the candidate trips for farmers and the match requests of both sides.

import { createClient } from '@/lib/supabase/server'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { avatarPublicUrl } from '@/lib/avatar/path'
import type { CompatibilityPair, MatchTrip } from '@/lib/matching/engine'

export type MatchRequest = {
  id: string
  status: string
  initiated_by: string
  offered_price: number | null
  agreed_price: number | null
  created_at: string
  accepted_at: string | null
  load_id: string
  load_type_id: string
  weight_kg: number
  load_origin: string
  load_destination: string
  load_deadline: string | null
  trip_id: string
  trip_origin: string
  trip_destination: string
  trip_via_states: string[]
  trip_departs_at: string
  // The price of the whole route with a full truck, or null when the trip has
  // no such price and the price is agreed by hand.
  trip_full_truck_price: number | null
  // How much the truck behind the trip can carry, in kg.
  trip_truck_capacity_kg: number | null
}

// The open trips a farmer may ask for, without any owner data.
export async function getOpenTrips(): Promise<{
  data: MatchTrip[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_open_trips')

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const trips = ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => ({
    id: String(row.trip_id),
    truck_id: String(row.truck_id),
    origin: String(row.origin),
    destination: String(row.destination),
    via_states: (row.via_states as string[] | null) ?? [],
    departs_at: String(row.departs_at),
    remaining_capacity_kg: Number(row.remaining_capacity_kg),
    truck_load_type_ids: (row.truck_load_type_ids as string[] | null) ?? [],
    accepted_load_type_ids: (row.accepted_load_type_ids as string[] | null) ?? [],
    full_truck_price:
      row.full_truck_price === null || row.full_truck_price === undefined
        ? null
        : Number(row.full_truck_price),
    truck_capacity_kg:
      row.truck_capacity_kg === null || row.truck_capacity_kg === undefined
        ? null
        : Number(row.truck_capacity_kg),
    accepted_load_count: Number(row.accepted_load_count ?? 0),
    driver:
      row.driver_id === null || row.driver_id === undefined
        ? null
        : {
            id: String(row.driver_id),
            name: (row.driver_name as string | null) ?? null,
            // The phone number and the plate number are not part of the
            // candidate list any more: they are only returned to the other
            // party of an accepted match.
            phone: null,
            avatar_url: avatarPublicUrl(row.driver_avatar_path as string | null),
            bio: (row.driver_bio as string | null) ?? null,
            truck_plate: null,
          },
  }))

  return { data: trips, error: null }
}

// The pairs of load types that may share a truck.
export async function getCompatibility(): Promise<{
  data: CompatibilityPair[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('load_compatibility')
    .select('type_a, type_b')

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'load_compatibility',
        action: 'read',
      }),
    }
  }

  return { data: (data ?? []) as CompatibilityPair[], error: null }
}

type RequestRow = {
  id: string
  status: string
  initiated_by: string | null
  offered_price: number | null
  agreed_price: number | null
  created_at: string
  accepted_at: string | null
  load_id: string
  trip_id: string
  loads: unknown
  trips: unknown
}

function toRequest(row: RequestRow): MatchRequest {
  const load = (row.loads ?? {}) as Record<string, unknown>
  const trip = (row.trips ?? {}) as Record<string, unknown>
  const truck = (trip.trucks ?? {}) as Record<string, unknown>

  return {
    id: row.id,
    status: row.status,
    initiated_by: row.initiated_by ?? 'farmer',
    offered_price: row.offered_price,
    agreed_price: row.agreed_price,
    created_at: row.created_at,
    accepted_at: row.accepted_at ?? null,
    load_id: row.load_id,
    load_type_id: String(load.load_type_id ?? ''),
    weight_kg: Number(load.weight_kg ?? 0),
    load_origin: String(load.origin ?? ''),
    load_destination: String(load.destination ?? ''),
    load_deadline: (load.deadline as string | null) ?? null,
    trip_id: row.trip_id,
    trip_origin: String(trip.origin ?? ''),
    trip_destination: String(trip.destination ?? ''),
    trip_via_states: (trip.via_states as string[] | null) ?? [],
    trip_departs_at: String(trip.departs_at ?? ''),
    trip_full_truck_price:
      trip.full_truck_price === null || trip.full_truck_price === undefined
        ? null
        : Number(trip.full_truck_price),
    trip_truck_capacity_kg:
      truck.capacity_kg === null || truck.capacity_kg === undefined
        ? null
        : Number(truck.capacity_kg),
  }
}

type FarmerRequestRow = {
  id: string
  status: string
  initiated_by: string | null
  offered_price: number | null
  agreed_price: number | null
  created_at: string
  accepted_at: string | null
  load_id: string
  trip_id: string
  load_type_id: string
  weight_kg: number
  load_origin: string
  load_destination: string
  load_deadline: string | null
  trip_origin: string
  trip_destination: string
  trip_via_states: string[] | null
  trip_departs_at: string
  trip_full_truck_price: number | null
  truck_capacity_kg: number | null
}

function fromFarmerRequestRow(row: FarmerRequestRow): MatchRequest {
  return {
    id: row.id,
    status: row.status,
    initiated_by: row.initiated_by ?? 'farmer',
    offered_price: row.offered_price,
    agreed_price: row.agreed_price,
    created_at: row.created_at,
    accepted_at: row.accepted_at ?? null,
    load_id: row.load_id,
    load_type_id: row.load_type_id,
    weight_kg: row.weight_kg,
    load_origin: row.load_origin,
    load_destination: row.load_destination,
    load_deadline: row.load_deadline ?? null,
    trip_id: row.trip_id,
    trip_origin: row.trip_origin,
    trip_destination: row.trip_destination,
    trip_via_states: row.trip_via_states ?? [],
    trip_departs_at: row.trip_departs_at,
    trip_full_truck_price: row.trip_full_truck_price,
    trip_truck_capacity_kg: row.truck_capacity_kg,
  }
}

// The requests the signed-in farmer has sent for their own loads. The
// farmer_requests() function reads the farmer's matches with the truck
// capacity the system quote needs, without handing the browser a direct read
// of another owner's truck row.
export async function getFarmerRequests(): Promise<{
  data: MatchRequest[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('farmer_requests')

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as FarmerRequestRow[]

  return {
    data: rows.map((row) => fromFarmerRequestRow(row)),
    error: null,
  }
}

// The requests on the truck owner's own trips: the ones waiting for an answer,
// the ones that were accepted and the ones that were declined, so the owner
// can see the whole history and whether the farmer has paid yet.
export async function getOwnerRequests(
  tripIds: string[],
): Promise<{
  data: MatchRequest[]
  error: string | null
}> {
  if (tripIds.length === 0) {
    return { data: [], error: null }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('matches')
    .select(
      'id, status, initiated_by, offered_price, agreed_price, created_at, accepted_at, load_id, trip_id, loads(load_type_id, weight_kg, origin, destination, deadline), trips!inner(origin, destination, via_states, departs_at, full_truck_price, trucks!inner(capacity_kg))',
    )
    .in('trip_id', tripIds)
    .in('status', ['pending', 'accepted', 'declined'])
    .order('created_at', { ascending: false })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as RequestRow[]

  return {
    data: rows.map((row) => toRequest(row)),
    error: null,
  }
}
