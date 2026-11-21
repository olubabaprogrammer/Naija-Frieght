// Reads the marketplace boards, one board detail and the safe contact of the
// other party, through the database functions that expose no private fields.

import { databaseErrorMessage } from '@/lib/actions/helpers'
import { avatarPublicUrl } from '@/lib/avatar/path'
import {
  MARKETPLACE_PAGE_SIZE,
  rangeEnd,
  rangeStart,
  type MarketplaceParams,
} from '@/lib/marketplace/filters'
import { createClient } from '@/lib/supabase/server'

export type MarketplacePerson = {
  name: string | null
  business_name: string | null
  home_state: string | null
  avatar_url: string | null
}

export type BoardTrip = {
  id: string
  origin: string
  destination: string
  via_states: string[]
  departs_at: string
  remaining_capacity_kg: number
  truck_capacity_kg: number
  vehicle_type: string | null
  truck_load_type_ids: string[]
  accepted_load_type_ids: string[]
  full_truck_price: number | null
  accepted_load_count: number
  created_at: string
  is_mine: boolean
  owner: MarketplacePerson
}

export type BoardLoad = {
  id: string
  load_type_id: string
  weight_kg: number
  origin: string
  destination: string
  deadline: string
  description: string | null
  created_at: string
  is_mine: boolean
  farmer: MarketplacePerson
}

export type MarketplaceMatch = {
  id: string
  status: string
  initiated_by: string
  offered_price: number | null
  agreed_price: number | null
  created_at: string
}

export type CounterpartyContact = {
  name: string | null
  phone: string | null
}

type Row = Record<string, unknown>

function numberOf(value: unknown): number | null {
  if (value === null || value === undefined) return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((entry) => String(entry)) : []
}

function toPerson(row: Row, prefix: 'owner' | 'farmer'): MarketplacePerson {
  const name = row[`${prefix}_name`]
  const businessName = row[`${prefix}_business_name`]
  const homeState = row[`${prefix}_home_state`]
  const avatarPath = row[`${prefix}_avatar_path`]

  return {
    name: typeof name === 'string' ? name : null,
    business_name: typeof businessName === 'string' ? businessName : null,
    home_state: typeof homeState === 'string' ? homeState : null,
    avatar_url: avatarPublicUrl(
      typeof avatarPath === 'string' ? avatarPath : null,
    ),
  }
}

function toBoardTrip(row: Row): BoardTrip {
  return {
    id: String(row.trip_id),
    origin: String(row.origin ?? ''),
    destination: String(row.destination ?? ''),
    via_states: stringArray(row.via_states),
    departs_at: String(row.departs_at ?? ''),
    remaining_capacity_kg: Number(row.remaining_capacity_kg ?? 0),
    truck_capacity_kg: Number(row.truck_capacity_kg ?? 0),
    vehicle_type: typeof row.vehicle_type === 'string' ? row.vehicle_type : null,
    truck_load_type_ids: stringArray(row.truck_load_type_ids),
    accepted_load_type_ids: stringArray(row.accepted_load_type_ids),
    full_truck_price: numberOf(row.full_truck_price),
    accepted_load_count: Number(row.accepted_load_count ?? 0),
    created_at: String(row.created_at ?? ''),
    is_mine: row.is_mine === true,
    owner: toPerson(row, 'owner'),
  }
}

function toBoardLoad(row: Row): BoardLoad {
  return {
    id: String(row.load_id),
    load_type_id: String(row.load_type_id ?? ''),
    weight_kg: Number(row.weight_kg ?? 0),
    origin: String(row.origin ?? ''),
    destination: String(row.destination ?? ''),
    deadline: String(row.deadline ?? ''),
    description: typeof row.description === 'string' ? row.description : null,
    created_at: String(row.created_at ?? ''),
    is_mine: row.is_mine === true,
    farmer: toPerson(row, 'farmer'),
  }
}

// The open trips of the board, with the total count for the pagination.
export async function getBoardTrips(params: MarketplaceParams): Promise<{
  data: BoardTrip[]
  total: number
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('board_trips', {
    p_origin: params.origin,
    p_destination: params.destination,
    p_load_type: params.type,
    p_from: rangeStart(params.from),
    p_to: rangeEnd(params.to),
    p_sort: params.sort === 'heaviest' ? 'soonest' : params.sort,
    p_limit: MARKETPLACE_PAGE_SIZE,
    p_offset: (params.page - 1) * MARKETPLACE_PAGE_SIZE,
    p_mine: params.mine,
  })

  if (error) {
    return {
      data: [],
      total: 0,
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as Row[]

  return {
    data: rows.map(toBoardTrip),
    total: rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0,
    error: null,
  }
}

// The open loads of the board, with the total count for the pagination.
export async function getBoardLoads(params: MarketplaceParams): Promise<{
  data: BoardLoad[]
  total: number
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('board_loads', {
    p_origin: params.origin,
    p_destination: params.destination,
    p_load_type: params.type,
    p_from: rangeStart(params.from),
    p_to: rangeEnd(params.to),
    p_sort: params.sort,
    p_limit: MARKETPLACE_PAGE_SIZE,
    p_offset: (params.page - 1) * MARKETPLACE_PAGE_SIZE,
    p_mine: params.mine,
  })

  if (error) {
    return {
      data: [],
      total: 0,
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as Row[]

  return {
    data: rows.map(toBoardLoad),
    total: rows.length > 0 ? Number(rows[0].total_count ?? 0) : 0,
    error: null,
  }
}

// One open trip for the detail page.
export async function getMarketplaceTrip(tripId: string): Promise<{
  data: BoardTrip | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('marketplace_trip_detail', {
    p_trip_id: tripId,
  })

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const row = ((data ?? []) as unknown as Row[])[0]

  return { data: row ? toBoardTrip(row) : null, error: null }
}

// One open load for the detail page.
export async function getMarketplaceLoad(loadId: string): Promise<{
  data: BoardLoad | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('marketplace_load_detail', {
    p_load_id: loadId,
  })

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  const row = ((data ?? []) as unknown as Row[])[0]

  return { data: row ? toBoardLoad(row) : null, error: null }
}

// The latest match between one load and one trip, if there is one. The row
// level security only returns a match to its farmer and its truck owner.
export async function getMatchBetween(
  loadId: string,
  tripId: string,
): Promise<{
  data: MarketplaceMatch | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('matches')
    .select('id, status, initiated_by, offered_price, agreed_price, created_at')
    .eq('load_id', loadId)
    .eq('trip_id', tripId)
    .order('created_at', { ascending: false })
    .limit(1)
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

  if (!data) return { data: null, error: null }

  return {
    data: {
      id: String(data.id),
      status: String(data.status),
      initiated_by: String(data.initiated_by ?? 'farmer'),
      offered_price: numberOf(data.offered_price),
      agreed_price: numberOf(data.agreed_price),
      created_at: String(data.created_at ?? ''),
    },
    error: null,
  }
}

// The name and the phone of the other party of an accepted match, or null
// when the signed-in user is not part of it or it is not accepted yet.
export async function getCounterpartyContact(matchId: string): Promise<{
  data: CounterpartyContact | null
  error: string | null
}> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('counterparty_contact', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read the contact',
      }),
    }
  }

  const row = ((data ?? []) as unknown as Row[])[0]

  if (!row) return { data: null, error: null }

  return {
    data: {
      name: typeof row.contact_name === 'string' ? row.contact_name : null,
      phone: typeof row.contact_phone === 'string' ? row.contact_phone : null,
    },
    error: null,
  }
}
