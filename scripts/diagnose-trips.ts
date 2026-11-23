// Read-only diagnosis of the Marketplace "Available trucks" board: duplicate
// trips in the database, what board_trips() returns, and why one truck owner's
// trips may be missing. It reads the service-role key from .env.local and
// NEVER prints it. It only selects and calls read-only functions.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

type AdminClient = SupabaseClient<any, 'public', any>

type TripRow = {
  id: string
  truck_id: string
  origin: string
  destination: string
  via_states: string[] | null
  departs_at: string
  remaining_capacity_kg: number
  status: string
  created_at: string
}

type TruckRow = {
  id: string
  owner_id: string
  plate_number: string
  capacity_kg: number
}

type UserRow = {
  id: string
  email: string | null
}

function findProjectRoot(): string {
  let folder = process.cwd()

  for (let step = 0; step < 10; step += 1) {
    if (existsSync(join(folder, '.env.local'))) return folder

    const parent = dirname(folder)

    if (parent === folder) break

    folder = parent
  }

  return process.cwd()
}

function readEnvFile(path: string): Record<string, string> {
  const values: Record<string, string> = {}

  let content: string

  try {
    content = readFileSync(path, 'utf8')
  } catch {
    return values
  }

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim()

    if (!trimmed || trimmed.startsWith('#')) continue

    const separator = trimmed.indexOf('=')

    if (separator === -1) continue

    const key = trimmed.slice(0, separator).trim()
    let value = trimmed.slice(separator + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    values[key] = value
  }

  return values
}

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

function routeKey(trip: TripRow): string {
  return JSON.stringify([
    trip.truck_id,
    trip.origin,
    trip.destination,
    trip.via_states ?? [],
    trip.departs_at,
  ])
}

function isFuture(value: string): boolean {
  const time = new Date(value).getTime()

  return Number.isFinite(time) && time > Date.now()
}

async function readUsersByEmail(
  supabase: AdminClient,
  email: string,
): Promise<UserRow | null> {
  const perPage = 200

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage })

    if (error) {
      fail(`Could not read the users of the project: ${error.message}`)
    }

    const users = data?.users ?? []

    for (const user of users) {
      if (user.email?.toLowerCase() === email.toLowerCase()) {
        return { id: user.id, email: user.email }
      }
    }

    if (users.length < perPage) break
  }

  return null
}

async function readAllTrips(supabase: AdminClient): Promise<TripRow[]> {
  const pageSize = 1000
  const rows: TripRow[] = []

  for (let page = 0; page < 100; page += 1) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from('trips')
      .select(
        'id, truck_id, origin, destination, via_states, departs_at, remaining_capacity_kg, status, created_at',
      )
      .order('created_at', { ascending: true })
      .range(from, to)

    if (error) {
      fail(`Could not read the trips: ${error.message}`)
    }

    const batch = (data ?? []) as TripRow[]
    rows.push(...batch)

    if (batch.length < pageSize) break
  }

  return rows
}

async function readAllMatches(supabase: AdminClient): Promise<{ trip_id: string }[]> {
  const pageSize = 1000
  const rows: { trip_id: string }[] = []

  for (let page = 0; page < 100; page += 1) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from('matches')
      .select('trip_id')
      .order('trip_id', { ascending: true })
      .range(from, to)

    if (error) {
      fail(`Could not read the matches: ${error.message}`)
    }

    const batch = (data ?? []) as { trip_id: string }[]
    rows.push(...batch)

    if (batch.length < pageSize) break
  }

  return rows
}

async function readAllTrucks(supabase: AdminClient): Promise<TruckRow[]> {
  const pageSize = 1000
  const rows: TruckRow[] = []

  for (let page = 0; page < 100; page += 1) {
    const from = page * pageSize
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from('trucks')
      .select('id, owner_id, plate_number, capacity_kg')
      .order('id', { ascending: true })
      .range(from, to)

    if (error) {
      fail(`Could not read the trucks: ${error.message}`)
    }

    const batch = (data ?? []) as TruckRow[]
    rows.push(...batch)

    if (batch.length < pageSize) break
  }

  return rows
}

async function main() {
  const projectRoot = findProjectRoot()
  const envLocal = readEnvFile(join(projectRoot, '.env.local'))
  const projectUrl = envLocal.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = envLocal.SUPABASE_SERVICE_ROLE_KEY

  if (!projectUrl) {
    fail(
      'NEXT_PUBLIC_SUPABASE_URL is not in .env.local. This read-only script does not guess a project.',
    )
  }

  if (!serviceRoleKey) {
    fail(
      'SUPABASE_SERVICE_ROLE_KEY is not in .env.local. The diagnostic needs the service-role key to read every trip and match; add it to .env.local and run the script again. The key is never printed.',
    )
  }

  if (!serviceRoleKey.includes('.')) {
    fail('The SUPABASE_SERVICE_ROLE_KEY in .env.local does not look like a JWT.')
  }

  const supabase = createClient<any, 'public', any>(
    projectUrl,
    serviceRoleKey,
    { auth: { persistSession: false, autoRefreshToken: false } },
  )

  const { error: pingError } = await supabase
    .from('trips')
    .select('id')
    .limit(1)

  if (pingError) {
    fail(
      `Could not reach the Supabase project of .env.local: ${pingError.message}`,
    )
  }

  const ownerEmail = process.argv[2]?.trim() || null

  console.log(`Read-only diagnostic on ${projectUrl}`)
  console.log('The service-role key was read from .env.local and was not printed.')

  const trips = await readAllTrips(supabase)
  const matches = await readAllMatches(supabase)
  const trucks = await readAllTrucks(supabase)
  const truckById = new Map(trucks.map((truck) => [truck.id, truck]))

  const matchCountByTrip = new Map<string, number>()

  for (const match of matches) {
    matchCountByTrip.set(
      match.trip_id,
      (matchCountByTrip.get(match.trip_id) ?? 0) + 1,
    )
  }

  const openTrips = trips.filter((trip) => trip.status === 'open')
  const openGroups = new Map<string, TripRow[]>()

  for (const trip of openTrips) {
    const key = routeKey(trip)
    const group = openGroups.get(key) ?? []
    group.push(trip)
    openGroups.set(key, group)
  }

  const allGroups = new Map<string, TripRow[]>()

  for (const trip of trips) {
    const key = routeKey(trip)
    const group = allGroups.get(key) ?? []
    group.push(trip)
    allGroups.set(key, group)
  }

  const duplicateOpenGroups = [...openGroups.values()].filter(
    (group) => group.length > 1,
  )
  const duplicateAnyGroups = [...allGroups.values()].filter(
    (group) => group.length > 1,
  )

  console.log('')
  console.log('== Duplicate trips in the database ==')
  console.log(`All trips: ${trips.length}; open trips: ${openTrips.length}`)
  console.log(
    `Duplicate groups by (truck, origin, destination, via_states, departs_at): ${duplicateAnyGroups.length} (any status), ${duplicateOpenGroups.length} (open only)`,
  )

  if (duplicateOpenGroups.length === 0) {
    console.log('No duplicate OPEN trip rows were found in the database.')
  }

  for (const group of duplicateOpenGroups) {
    const first = group[0]
    const truck = truckById.get(first.truck_id)

    console.log('')
    console.log(
      `GROUP ${truck?.plate_number ?? first.truck_id}: ${first.origin} -> ${first.destination} via ${JSON.stringify(first.via_states ?? [])} at ${first.departs_at}`,
    )

    for (const trip of group) {
      const count = matchCountByTrip.get(trip.id) ?? 0
      console.log(
        `  ${trip.id} status=${trip.status} created_at=${trip.created_at} remaining=${trip.remaining_capacity_kg} matches=${count}`,
      )
    }
  }

  console.log('')
  console.log('== What board_trips() returns ==')

  const { data: boardData, error: boardError } = await supabase.rpc('board_trips', {
    p_origin: null,
    p_destination: null,
    p_load_type: null,
    p_from: null,
    p_to: null,
    p_sort: 'soonest',
    p_limit: 60,
    p_offset: 0,
    p_mine: false,
  })

  let boardIds: Set<string> | null = null

  if (boardError) {
    console.log(
      `board_trips() could not be called with the service-role key: ${boardError.message}`,
    )
    console.log(
      'That is expected when auth.uid() is empty for the service role; the board itself requires a signed-in user.',
    )
  } else {
    const rows = (boardData ?? []) as { trip_id: string; total_count: number }[]
    boardIds = new Set(rows.map((row) => String(row.trip_id)))
    console.log(
      `board_trips() returned ${rows.length} rows for the first page (p_limit=60), total_count=${rows[0]?.total_count ?? 0}.`,
    )

    const boardGroups = new Map<string, string[]>()
    for (const row of rows) {
      const trip = trips.find((entry) => entry.id === row.trip_id)
      if (!trip) continue
      const key = routeKey(trip)
      const ids = boardGroups.get(key) ?? []
      ids.push(trip.id)
      boardGroups.set(key, ids)
    }

    const boardDuplicateGroups = [...boardGroups.values()].filter(
      (ids) => ids.length > 1,
    )

    if (boardDuplicateGroups.length === 0) {
      console.log(
        'board_trips() returned one row per trip; no fan-out was seen in its output.',
      )
    } else {
      console.log(
        `board_trips() returned ${boardDuplicateGroups.length} route group(s) more than once.`,
      )
      for (const ids of boardDuplicateGroups) {
        console.log(`  ${ids.join(', ')}`)
      }
    }
  }

  console.log('')
  console.log('== Trips hidden from the board by its own conditions ==')
  const profilesResult = await supabase.from('profiles').select('id, full_name')
  const profileIds = new Set(
    ((profilesResult.data ?? []) as { id: string }[]).map((row) => row.id),
  )
  const loadTypesResult = await supabase
    .from('truck_load_types')
    .select('truck_id, load_type_id')
  const loadTypeTruckIds = new Set(
    ((loadTypesResult.data ?? []) as { truck_id: string }[]).map(
      (row) => row.truck_id,
    ),
  )

  const hiddenTrips = openTrips.filter((trip) => {
    const truck = truckById.get(trip.truck_id)

    return (
      !truck ||
      !isFuture(trip.departs_at) ||
      Number(trip.remaining_capacity_kg) <= 0 ||
      !profileIds.has(truck.owner_id)
    )
  })

  if (hiddenTrips.length === 0) {
    console.log(
      'Every open trip passes status, future departure, capacity, truck and owner-profile checks.',
    )
  } else {
    for (const trip of hiddenTrips) {
      const truck = truckById.get(trip.truck_id)
      console.log(
        `  ${trip.id} ${trip.origin}->${trip.destination} ${trip.departs_at}: ${[
          !truck ? 'truck missing' : null,
          !isFuture(trip.departs_at) ? 'departure is not in the future' : null,
          Number(trip.remaining_capacity_kg) <= 0
            ? 'remaining capacity is zero'
            : null,
          truck && !profileIds.has(truck.owner_id)
            ? 'owner profile row missing'
            : null,
        ]
          .filter(Boolean)
          .join(', ')}`,
      )
    }
  }

  if (!ownerEmail) {
    console.log('')
    console.log(
      'No owner email was given. Run again as: npx tsx scripts/diagnose-trips.ts owner@example.com',
    )
    return
  }

  console.log('')
  console.log(`== Trips of ${ownerEmail} ==`)

  const user = await readUsersByEmail(supabase, ownerEmail)

  if (!user) {
    console.log('No auth user has that email address.')
    return
  }

  console.log(`User id: ${user.id}`)
  console.log(`Profile row exists: ${profileIds.has(user.id) ? 'yes' : 'NO'}`)

  const ownerTrucks = trucks.filter((truck) => truck.owner_id === user.id)

  if (ownerTrucks.length === 0) {
    console.log('That user has no trucks.')
    return
  }

  const ownerTruckIds = new Set(ownerTrucks.map((truck) => truck.id))
  const ownerTrips = trips.filter((trip) => ownerTruckIds.has(trip.truck_id))

  if (ownerTrips.length === 0) {
    console.log('That user has no trips.')
    return
  }

  ownerTrips.sort((a, b) => a.departs_at.localeCompare(b.departs_at))

  for (const trip of ownerTrips) {
    const truck = truckById.get(trip.truck_id)
    const hasLoadTypes = truck ? loadTypeTruckIds.has(truck.id) : false
    const hasProfile = truck ? profileIds.has(truck.owner_id) : false
    const future = isFuture(trip.departs_at)
    const capacity = Number(trip.remaining_capacity_kg) > 0
    const open = trip.status === 'open'
    const boardPasses =
      open && future && capacity && Boolean(truck) && hasProfile
    const inBoard = boardIds ? boardIds.has(trip.id) : null

    console.log('')
    console.log(`${trip.id} ${trip.origin} -> ${trip.destination}`)
    console.log(`  via: ${JSON.stringify(trip.via_states ?? [])}`)
    console.log(`  departs_at: ${trip.departs_at} (ISO stored by the database)`)
    console.log(
      `  status open: ${open ? 'yes' : `NO (${trip.status})`}; departure future: ${future ? 'yes' : 'NO'}; remaining_capacity_kg > 0: ${capacity ? 'yes' : 'NO'}`,
    )
    console.log(
      `  truck exists: ${truck ? `yes (${truck.plate_number})` : 'NO'}; truck has load types: ${hasLoadTypes ? 'yes' : 'NO'}; owner profile exists: ${hasProfile ? 'yes' : 'NO'}`,
    )
    console.log(
      `  passes every board_trips() condition (no filters): ${boardPasses ? 'yes' : 'NO'}`,
    )
    console.log(
      `  seen in the board_trips() output: ${inBoard === null ? 'not checked (the RPC needs a signed-in user)' : inBoard ? 'yes' : 'NO'}`,
    )
    console.log(`  matches on the trip: ${matchCountByTrip.get(trip.id) ?? 0}`)
  }

  console.log('')
  console.log('Marketplace page checks to do by hand:')
  console.log('  - Open /marketplace/trucks (a truck owner lands on /marketplace/loads by default).')
  console.log('  - Clear the origin/destination/type/date filters and the Only mine box.')
  console.log('  - Sort by Newest posts as well as Leaving soonest, and check page 2.')
  console.log('  - Reload after posting: the board is force-dynamic, but a stale prefetched route is cleared only by revalidatePath.')
}

main().catch((error) => {
  console.error(
    `The diagnostic failed: ${
      error instanceof Error ? error.message : 'unknown error'
    }`,
  )
  process.exit(1)
})
