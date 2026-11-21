// The reads of the admin area: the overview, every shipment, the disputes and the log of admin actions.

import { databaseErrorMessage } from '@/lib/actions/helpers'
import { parseBreakdown, type PriceBreakdown } from '@/lib/pricing/breakdown'
import { createClient } from '@/lib/supabase/server'
import {
  currentStage,
  currentStageLabel,
  type ShipmentEvent,
  type ShipmentStage,
} from '@/lib/shipments/stages'

// The admin list shows every shipment, so it is fetched in one go. The list is
// capped to keep the page fast; the filters narrow it down.
const MAX_SHIPMENT_ROWS = 500

const SHIPMENT_SELECT = `
  id,
  status,
  agreed_price,
  offered_price,
  price_breakdown,
  created_at,
  accepted_at,
  loads!inner(
    id,
    load_type_id,
    description,
    weight_kg,
    origin,
    destination,
    farmer:profiles!loads_farmer_id_fkey(full_name, phone)
  ),
  trips!inner(
    id,
    origin,
    destination,
    via_states,
    trucks!inner(
      id,
      plate_number,
      owner:profiles!trucks_owner_id_fkey(full_name, phone)
    )
  ),
  payments(id, reference, status, payout_status, amount_kobo, paid_at, released_at),
  shipment_events(stage, created_at, note)
`

export type AdminPayment = {
  id: string
  reference: string
  status: string
  payout_status: string
  amount_kobo: number
  paid_at: string | null
  released_at: string | null
}

export type AdminShipment = {
  id: string
  status: string
  price: number | null
  created_at: string
  accepted_at: string | null
  load_type: string
  load_description: string | null
  weight_kg: number
  load_origin: string
  load_destination: string
  farmer_name: string
  farmer_phone: string | null
  trip_origin: string
  trip_via_states: string[]
  trip_destination: string
  plate_number: string
  owner_name: string
  owner_phone: string | null
  payment: AdminPayment | null
  // How the price was worked out, when it was worked out at all.
  price_breakdown: PriceBreakdown | null
  events: ShipmentEvent[]
  stage: ShipmentStage | null
  stage_label: string
  dispute_note: string | null
}

export type AdminDispute = {
  id: string
  match_id: string
  reference: string
  status: string
  amount_kobo: number
  created_at: string
  farmer_name: string
  owner_name: string
  route: string
  dispute_note: string | null
}

export type AdminAction = {
  id: string
  action: string
  note: string
  created_at: string
  match_id: string | null
  payment_id: string | null
  admin_name: string
}

export type AdminShipmentFilters = {
  payoutStatus?: string
  stage?: string
  reference?: string
}

// The numbers of the overview page. The json is shaped by admin_overview() in
// the database; the pure module lib/admin/summary.ts turns it into the
// numbers that are shown.
export async function getAdminOverview(): Promise<{
  data: unknown
  error: string | null
}> {
  const supabase = await createClient()

  const { data, error } = await supabase.rpc('admin_overview')

  if (error) {
    return {
      data: null,
      error: databaseErrorMessage(error, {
        table: 'admin_overview',
        action: 'read',
      }),
    }
  }

  return { data: data ?? null, error: null }
}

// Every shipment of the app, with the load, the route, both parties, the
// price, the payment and the stage the shipment is at. The payout status and
// the payment reference are filtered in the database; the stage is filtered
// here, because the current stage is the last event of the timeline.
export async function getAdminShipments(filters: AdminShipmentFilters = {}): Promise<{
  data: AdminShipment[]
  error: string | null
}> {
  const supabase = await createClient()

  let query = supabase.from('matches').select(SHIPMENT_SELECT)

  if (filters.payoutStatus) {
    query = query.eq('payments.payout_status', filters.payoutStatus)
  }

  if (filters.reference) {
    query = query.ilike('payments.reference', `%${escapeForLike(filters.reference)}%`)
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(MAX_SHIPMENT_ROWS)

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  const shipments = ((data ?? []) as unknown[]).map((row) =>
    toShipment(row as Record<string, unknown>),
  )

  const filtered = filters.stage
    ? filters.stage === 'not_started'
      ? shipments.filter((shipment) => shipment.stage === null)
      : shipments.filter((shipment) => shipment.stage === filters.stage)
    : shipments

  return { data: filtered, error: null }
}

// One shipment of the admin area, with everything that is known about it.
export async function getAdminShipment(matchId: string): Promise<{
  data: AdminShipment | null
  error: string | null
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('matches')
    .select(SHIPMENT_SELECT)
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

  return {
    data: toShipment(data as unknown as Record<string, unknown>),
    error: null,
  }
}

// The disputed payments, the oldest one first.
export async function getAdminDisputes(): Promise<{
  data: AdminDispute[]
  error: string | null
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, match_id, reference, status, payout_status, amount_kobo, created_at, matches!inner(id, loads!inner(origin, destination, farmer:profiles!loads_farmer_id_fkey(full_name)), trips!inner(trucks!inner(plate_number, owner:profiles!trucks_owner_id_fkey(full_name))), shipment_events(stage, note, created_at))',
    )
    .eq('payout_status', 'disputed')
    .order('created_at', { ascending: true })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'payments',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[]

  return { data: rows.map((row) => toDispute(row)), error: null }
}

// The log of the admin actions, the newest one first.
export async function getAdminActions(limit = 200): Promise<{
  data: AdminAction[]
  error: string | null
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('admin_actions')
    .select('id, action, note, created_at, match_id, payment_id, admin_id')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'admin_actions',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[]
  const names = await getAdminNames(
    rows.map((row) => String(row.admin_id ?? '')),
  )

  return { data: rows.map((row) => toAction(row, names)), error: null }
}

// The decisions an admin already took on one shipment, the newest one first.
export async function getAdminActionsForMatch(matchId: string): Promise<{
  data: AdminAction[]
  error: string | null
}> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('admin_actions')
    .select('id, action, note, created_at, match_id, payment_id, admin_id')
    .eq('match_id', matchId)
    .order('created_at', { ascending: false })

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'admin_actions',
        action: 'read',
      }),
    }
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[]
  const names = await getAdminNames(
    rows.map((row) => String(row.admin_id ?? '')),
  )

  return { data: rows.map((row) => toAction(row, names)), error: null }
}

// One row of the log.
function toAction(
  row: Record<string, unknown>,
  names: Map<string, string>,
): AdminAction {
  const adminId = String(row.admin_id ?? '')

  return {
    id: String(row.id),
    action: String(row.action),
    note: String(row.note ?? ''),
    created_at: String(row.created_at),
    match_id: row.match_id ? String(row.match_id) : null,
    payment_id: row.payment_id ? String(row.payment_id) : null,
    admin_name: names.get(adminId) ?? 'Unknown',
  }
}

// The names of the admins behind the rows of the log.
async function getAdminNames(adminIds: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>()
  const ids = [...new Set(adminIds)].filter(Boolean)

  if (ids.length === 0) {
    return names
  }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', ids)

  if (error) {
    return names
  }

  const rows = (data ?? []) as unknown as Record<string, unknown>[]

  for (const row of rows) {
    const id = String(row.id ?? '')

    names.set(id, nameOf(row))
  }

  return names
}

// One shipment of the matches, with the parties, the payment and the events.
function toShipment(row: Record<string, unknown>): AdminShipment {
  const load = asObject(row.loads)
  const trip = asObject(row.trips)
  const truck = asObject(trip.trucks)
  const payment = asObject(row.payments)
  const events = toEvents(row.shipment_events)
  const farmer = asObject(load.farmer)
  const owner = asObject(truck.owner)

  const stage = currentStage(events)
  const dispute = events.find((event) => event.stage === 'disputed')

  return {
    id: String(row.id),
    status: String(row.status ?? ''),
    price: toNumberOrNull(row.agreed_price) ?? toNumberOrNull(row.offered_price),
    created_at: String(row.created_at ?? ''),
    accepted_at: row.accepted_at ? String(row.accepted_at) : null,
    load_type: String(load.load_type_id ?? ''),
    load_description: (load.description as string | null) ?? null,
    weight_kg: toNumber(load.weight_kg),
    load_origin: String(load.origin ?? ''),
    load_destination: String(load.destination ?? ''),
    farmer_name: nameOf(farmer),
    farmer_phone: phoneOf(farmer),
    trip_origin: String(trip.origin ?? ''),
    trip_via_states: (trip.via_states as string[] | null) ?? [],
    trip_destination: String(trip.destination ?? ''),
    plate_number: String(truck.plate_number ?? ''),
    owner_name: nameOf(owner),
    owner_phone: phoneOf(owner),
    payment: Object.keys(payment).length
      ? {
          id: String(payment.id ?? ''),
          reference: String(payment.reference ?? ''),
          status: String(payment.status ?? ''),
          payout_status: String(payment.payout_status ?? ''),
          amount_kobo: toNumber(payment.amount_kobo),
          paid_at: payment.paid_at ? String(payment.paid_at) : null,
          released_at: payment.released_at ? String(payment.released_at) : null,
        }
      : null,
    price_breakdown: parseBreakdown(row.price_breakdown),
    events,
    stage,
    stage_label: currentStageLabel(events),
    dispute_note: dispute?.note ?? null,
  }
}

// One disputed payment with the shipment it belongs to.
function toDispute(row: Record<string, unknown>): AdminDispute {
  const match = asObject(row.matches)
  const load = asObject(match.loads)
  const trip = asObject(match.trips)
  const truck = asObject(trip.trucks)
  const farmer = asObject(load.farmer)
  const owner = asObject(truck.owner)
  const events = toEvents(match.shipment_events)
  const dispute = events.find((event) => event.stage === 'disputed')

  return {
    id: String(row.id),
    match_id: String(row.match_id ?? ''),
    reference: String(row.reference ?? ''),
    status: String(row.status ?? ''),
    amount_kobo: toNumber(row.amount_kobo),
    created_at: String(row.created_at ?? ''),
    farmer_name: nameOf(farmer),
    owner_name: nameOf(owner),
    route: `${String(load.origin ?? '')} to ${String(load.destination ?? '')}`,
    dispute_note: dispute?.note ?? null,
  }
}

// The events of a shipment, oldest first.
function toEvents(raw: unknown): ShipmentEvent[] {
  const rows = Array.isArray(raw) ? raw : []

  return rows
    .map((row) => {
      const event = asObject(row)

      return {
        stage: String(event.stage ?? '') as ShipmentStage,
        created_at: String(event.created_at ?? ''),
        note: (event.note as string | null) ?? null,
      }
    })
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

// A joined row can come back as an object or as a list with one row in it.
function asObject(raw: unknown): Record<string, unknown> {
  if (!raw) return {}

  if (Array.isArray(raw)) {
    return asObject(raw[0])
  }

  if (typeof raw !== 'object') return {}

  return raw as Record<string, unknown>
}

function nameOf(row: Record<string, unknown>): string {
  const name = row.full_name

  return typeof name === 'string' && name.trim() ? name : 'Unknown'
}

function phoneOf(row: Record<string, unknown>): string | null {
  const phone = row.phone

  return typeof phone === 'string' && phone.trim() ? phone : null
}

function toNumber(value: unknown): number {
  const number = Number(value)

  return Number.isFinite(number) ? number : 0
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null

  const number = Number(value)

  return Number.isFinite(number) ? number : null
}

// The characters that mean something to the like filter are taken out of the
// search term, so a search never matches more than the user asked for.
function escapeForLike(value: string): string {
  return value.replace(/[%_]/g, '').trim()
}
