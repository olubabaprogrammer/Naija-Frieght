// Reads the signed-in truck owner's trucks and trips for the truck owner dashboard.

import { createClient } from '@/lib/supabase/server'
import { oneOf } from '@/lib/queries/embed'
import { databaseErrorMessage } from '@/lib/actions/helpers'

export type Truck = {
  id: string
  plate_number: string
  capacity_kg: number
  vehicle_type: string | null
  make_model: string | null
  year: number | null
  load_type_ids: string[]
  load_type_names: string[]
}

export type Trip = {
  id: string
  truck_id: string
  plate_number: string
  origin: string
  destination: string
  via_states: string[]
  departs_at: string
  remaining_capacity_kg: number
  status: string
  // The price of the whole route with a full truck, or null when the trip has
  // no such price.
  full_truck_price: number | null
  // How much the truck can carry, in kg.
  capacity_kg: number
}

type TruckRow = {
  id: string
  plate_number: string
  capacity_kg: number
  vehicle_type: string | null
  make_model: string | null
  year: number | null
  truck_load_types: { load_type_id: string; load_type: unknown }[] | null
}

type TripRow = {
  id: string
  truck_id: string
  origin: string
  destination: string
  via_states: string[] | null
  departs_at: string
  remaining_capacity_kg: number
  status: string
  full_truck_price: number | null
  trucks: unknown
}

export async function getOwnerTrucks(ownerId: string): Promise<{
  data: Truck[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trucks')
    .select(
      'id, plate_number, capacity_kg, vehicle_type, make_model, year, truck_load_types(load_type_id, load_type:load_types(id, name))',
    )
    .eq('owner_id', ownerId)
    .order('plate_number')

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'trucks',
        action: 'read',
      }),
    }
  }

  const trucks = (data ?? [] as unknown as TruckRow[]).map((row) => {
    const links = row.truck_load_types ?? []

    return {
      id: row.id,
      plate_number: row.plate_number,
      capacity_kg: row.capacity_kg,
      vehicle_type: row.vehicle_type ?? null,
      make_model: row.make_model ?? null,
      year: row.year === null || row.year === undefined ? null : Number(row.year),
      load_type_ids: links.map((link) => link.load_type_id),
      load_type_names: links
        .map((link) => oneOf<{ name: string }>(link.load_type)?.name)
        .filter((name): name is string => Boolean(name)),
    }
  })

  return { data: trucks, error: null }
}

export async function getOwnerTrips(ownerId: string): Promise<{
  data: Trip[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('trips')
    .select(
      'id, truck_id, origin, destination, via_states, departs_at, remaining_capacity_kg, status, full_truck_price, trucks!inner(plate_number, capacity_kg)',
    )
    .eq('trucks.owner_id', ownerId)
    .order('departs_at', { ascending: false })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const trips = (data ?? [] as unknown as TripRow[]).map((row) => ({
    id: row.id,
    truck_id: row.truck_id,
    plate_number: oneOf<{ plate_number: string }>(row.trucks)?.plate_number ?? '',
    origin: row.origin,
    destination: row.destination,
    via_states: row.via_states ?? [],
    departs_at: row.departs_at,
    remaining_capacity_kg: row.remaining_capacity_kg,
    status: row.status,
    full_truck_price:
      row.full_truck_price === null || row.full_truck_price === undefined
        ? null
        : Number(row.full_truck_price),
    capacity_kg: Number(
      oneOf<{ capacity_kg: number }>(row.trucks)?.capacity_kg ?? 0,
    ),
  }))

  return { data: trips, error: null }
}
