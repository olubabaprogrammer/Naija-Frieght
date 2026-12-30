// Reads the shipment details, the payment and the timeline events of a booked match.

import { createClient } from '@/lib/supabase/server'
import { oneOf } from '@/lib/queries/embed'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { parseBreakdown, type PriceBreakdown } from '@/lib/pricing/breakdown'
import type { ShipmentEvent, ShipmentStage } from '@/lib/shipments/stages'

export type ShipmentEventRow = ShipmentEvent & { match_id: string }

export type ShipmentMatch = {
  id: string
  status: string
  agreed_price: number | null
  offered_price: number | null
  created_at: string
  accepted_at: string | null
  load_id: string
  trip_id: string
  load_type_id: string
  load_type_name: string
  description: string | null
  weight_kg: number
  load_origin: string
  load_destination: string
  deadline: string | null
  trip_origin: string
  trip_via_states: string[]
  trip_destination: string
  trip_departs_at: string
  // How the price was worked out, when it was worked out at all.
  price_breakdown: PriceBreakdown | null
}

export type ShipmentPayment = {
  id: string
  match_id: string
  amount_kobo: number
  currency: string
  reference: string
  status: string
  payout_status: string
  paid_at: string | null
  released_at: string | null
  // When the payout is approved if the farmer says nothing. Set on arrival.
  auto_approve_at: string | null
}

type MatchRow = {
  id: string
  status: string
  agreed_price: number | null
  offered_price: number | null
  created_at: string
  accepted_at: string | null
  load_id: string
  trip_id: string
  price_breakdown: unknown
  loads: unknown
  trips: unknown
}

// The match behind a shipment, with the load and the route of the trip. The
// row level security of the tables decides what comes back: only the farmer
// and the truck owner of the match can read it.
export async function getShipmentMatch(matchId: string): Promise<{
  data: ShipmentMatch | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('matches')
    .select(
      'id, status, agreed_price, offered_price, created_at, accepted_at, load_id, trip_id, price_breakdown, loads!inner(load_type_id, description, weight_kg, origin, destination, deadline, load_types(name)), trips!inner(origin, destination, via_states, departs_at)',
    )
    .eq('id', matchId)
    .maybeSingle()

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  if (!data) {
    return { data: null, error: null }
  }

  const row = data as unknown as MatchRow
  const load = (row.loads ?? {}) as Record<string, unknown>
  const trip = (row.trips ?? {}) as Record<string, unknown>

  return {
    data: {
      id: row.id,
      status: row.status,
      agreed_price: row.agreed_price,
      offered_price: row.offered_price,
      created_at: row.created_at,
      accepted_at: row.accepted_at ?? null,
      load_id: row.load_id,
      trip_id: row.trip_id,
      load_type_id: String(load.load_type_id ?? ''),
      load_type_name: oneOf<{ name: string }>(load.load_types)?.name ?? '',
      description: (load.description as string | null) ?? null,
      weight_kg: Number(load.weight_kg ?? 0),
      load_origin: String(load.origin ?? ''),
      load_destination: String(load.destination ?? ''),
      deadline: (load.deadline as string | null) ?? null,
      trip_origin: String(trip.origin ?? ''),
      trip_via_states: (trip.via_states as string[] | null) ?? [],
      trip_destination: String(trip.destination ?? ''),
      trip_departs_at: String(trip.departs_at ?? ''),
      price_breakdown: parseBreakdown(row.price_breakdown),
    },
    error: null,
  }
}

// The payment of a shipment. Only the farmer who paid and the truck owner
// who is going to receive the money can read it.
export async function getShipmentPayment(matchId: string): Promise<{
  data: ShipmentPayment | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, match_id, amount_kobo, currency, reference, status, payout_status, paid_at, released_at, auto_approve_at',
    )
    .eq('match_id', matchId)
    .maybeSingle()

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'payments',
        action: 'read',
      }),
    }
  }

  if (!data) {
    return { data: null, error: null }
  }

  return { data: data as unknown as ShipmentPayment, error: null }
}

// The events of one shipment, oldest first.
export async function getShipmentEvents(matchId: string): Promise<{
  data: ShipmentEvent[]
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('shipment_events')
    .select('match_id, stage, note, created_at')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'shipment_events',
        action: 'read',
      }),
    }
  }

  return { data: toEvents(data), error: null }
}

// The events of several shipments at once, for the dashboards.
export async function getShipmentEventsForMatches(matchIds: string[]): Promise<{
  data: ShipmentEventRow[]
  error: string | null
}> {
  if (matchIds.length === 0) {
    return { data: [], error: null }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('shipment_events')
    .select('match_id, stage, note, created_at')
    .in('match_id', matchIds)
    .order('created_at', { ascending: true })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'shipment_events',
        action: 'read',
      }),
    }
  }

  return { data: toEvents(data) as ShipmentEventRow[], error: null }
}

// Which side of the match the signed-in user is on: 'farmer', 'truck_owner'
// or null when the user is not part of the match.
export async function getShipmentViewerRole(matchId: string): Promise<{
  data: 'farmer' | 'truck_owner' | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('shipment_viewer_role', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  const role = data === 'farmer' || data === 'truck_owner' ? data : null

  return { data: role, error: null }
}

// The stage names the database knows, so a row with an unknown stage is kept
// out of the timeline instead of breaking it.
function toEvents(data: unknown): ShipmentEvent[] {
  const rows = (data ?? []) as {
    match_id: string
    stage: string
    note: string | null
    created_at: string
  }[]

  return rows.map((row) => ({
    match_id: row.match_id,
    stage: row.stage as ShipmentStage,
    note: row.note,
    created_at: row.created_at,
  }))
}
