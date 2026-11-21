// Creates the two demo accounts (a farmer and a truck owner) with one truck,
// one open trip and one open load, so a reviewer can log in and use the app
// without setting anything up. It is idempotent: running it twice leaves the
// same two accounts behind.
//
// The script runs on the service-role key of .env.local and refuses to run
// against anything but that one project. It never writes to the admins
// table, so it can never make an admin.

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// The folder of the project: the nearest folder above the working directory
// that holds the .env.local of the project.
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

const projectRoot = findProjectRoot()

// The demo accounts. The e-mail addresses may be changed with the two
// environment variables below; the password always comes from DEMO_PASSWORD.
const DEMO_FARMER: DemoAccount = {
  email: process.env.DEMO_FARMER_EMAIL ?? 'farmer@demo.naijafreight.app',
  fullName: 'Amaka Demo Farmer',
  phone: '+2348000000001',
  role: 'farmer',
}

const DEMO_OWNER: DemoAccount = {
  email: process.env.DEMO_OWNER_EMAIL ?? 'owner@demo.naijafreight.app',
  fullName: 'Bayo Demo Truck Owner',
  phone: '+2348000000002',
  role: 'truck_owner',
}

const DEMO_PLATE = 'NAF-DEMO-001'
const DEMO_TRUCK_CAPACITY_KG = 8000
const DEMO_TRUCK_LOAD_TYPES = ['fresh_produce', 'dry_grains']

// The price of the whole route with a full truck, in naira. With it, every
// load on the trip pays its fair share instead of a price typed by hand.
const DEMO_FULL_TRUCK_PRICE = 150000

// Reads .env.local by hand, so the script knows exactly which project it was
// pointed at even when it is run without --env-file.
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

// The reference of the Supabase project in the URL, for example
// "abcdefghijklmnopqrst" in https://abcdefghijklmnopqrst.supabase.co.
function projectRefFromUrl(url: string): string | null {
  let parsed: URL

  try {
    parsed = new URL(url)
  } catch {
    return null
  }

  if (parsed.protocol !== 'https:') return null

  const host = parsed.hostname
  const isSupabaseHost =
    host.endsWith('.supabase.co') ||
    host.endsWith('.supabase.in') ||
    host.endsWith('.supabase.net')

  if (!isSupabaseHost) return null

  const ref = host.split('.')[0]

  return /^[a-z0-9-]+$/.test(ref) ? ref : null
}

// The project a service-role key belongs to. Supabase puts the reference of
// the project in the key itself, so a key from another project is caught
// before anything is written.
function projectRefFromKey(key: string): string | null {
  const parts = key.split('.')

  if (parts.length !== 3) return null

  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8'),
    ) as { ref?: string }

    return typeof payload.ref === 'string' ? payload.ref : null
  } catch {
    return null
  }
}

// The service-role client. The tables of the project are not typed here, so the
// rows are read as plain objects.
type AdminClient = SupabaseClient<any, 'public', any>

// A demo account. The role is only ever 'farmer' or 'truck_owner': there is
// no admin role here, so this script can never make an admin.
type DemoAccount = {
  email: string
  fullName: string
  phone: string
  role: 'farmer' | 'truck_owner'
}

type SeedUser = {
  id: string
  email: string
}

// Looks a user up by e-mail address, page by page.
async function findUserByEmail(
  supabase: AdminClient,
  email: string,
): Promise<SeedUser | null> {
  const perPage = 200

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage,
    })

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

// Creates the user when it is not there yet and makes sure the password and
// the confirmed e-mail address are always the ones of this run.
async function ensureUser(
  supabase: AdminClient,
  account: DemoAccount,
  password: string,
): Promise<SeedUser> {
  const existing = await findUserByEmail(supabase, account.email)

  if (existing) {
    const { error } = await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: {
        full_name: account.fullName,
        phone: account.phone,
        role: account.role,
      },
    })

    if (error) {
      fail(`Could not update the demo account ${account.email}: ${error.message}`)
    }

    return existing
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: account.email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: account.fullName,
      phone: account.phone,
      role: account.role,
    },
  })

  if (error || !data.user) {
    fail(`Could not create the demo account ${account.email}: ${error?.message ?? 'unknown error'}`)
  }

  return { id: data.user.id, email: account.email }
}

// The profile of a user. The row is written again every time, so a demo
// account always has the right name, phone and role.
async function ensureProfile(
  supabase: AdminClient,
  userId: string,
  account: DemoAccount,
): Promise<void> {
  const { error } = await supabase.from('profiles').upsert(
    {
      id: userId,
      full_name: account.fullName,
      phone: account.phone,
      role: account.role,
    },
    { onConflict: 'id' },
  )

  if (error) {
    fail(`Could not write the profile of ${account.email}: ${error.message}`)
  }
}

// The truck of the demo truck owner, with the load types it may carry.
async function ensureTruck(
  supabase: AdminClient,
  ownerId: string,
): Promise<string> {
  const { data: existing, error: lookupError } = await supabase
    .from('trucks')
    .select('id')
    .eq('plate_number', DEMO_PLATE)
    .maybeSingle()

  if (lookupError) {
    fail(`Could not read the demo truck: ${lookupError.message}`)
  }

  let truckId = (existing as { id: string } | null)?.id

  if (truckId) {
    const { error } = await supabase
      .from('trucks')
      .update({
        owner_id: ownerId,
        capacity_kg: DEMO_TRUCK_CAPACITY_KG,
      })
      .eq('id', truckId)

    if (error) {
      fail(`Could not update the demo truck: ${error.message}`)
    }
  } else {
    const { data, error } = await supabase
      .from('trucks')
      .insert({
        owner_id: ownerId,
        plate_number: DEMO_PLATE,
        capacity_kg: DEMO_TRUCK_CAPACITY_KG,
      })
      .select('id')
      .single()

    if (error || !data) {
      fail(`Could not create the demo truck: ${error?.message ?? 'unknown error'}`)
    }

    truckId = (data as { id: string }).id
  }

  for (const loadTypeId of DEMO_TRUCK_LOAD_TYPES) {
    const { error } = await supabase
      .from('truck_load_types')
      .upsert(
        { truck_id: truckId, load_type_id: loadTypeId },
        { onConflict: 'truck_id,load_type_id', ignoreDuplicates: true },
      )

    if (error) {
      fail(`Could not set the load types of the demo truck: ${error.message}`)
    }
  }

  return truckId
}

// The open trip of the demo truck owner: Lagos to Kano, leaving in two days.
async function ensureTrip(
  supabase: AdminClient,
  truckId: string,
): Promise<void> {
  const { data: existing, error: lookupError } = await supabase
    .from('trips')
    .select('id')
    .eq('truck_id', truckId)
    .eq('origin', 'Lagos')
    .eq('destination', 'Kano')
    .eq('status', 'open')
    .limit(1)

  if (lookupError) {
    fail(`Could not read the demo trip: ${lookupError.message}`)
  }

  if ((existing ?? []).length > 0) {
    // The trip is there, but it may have been used already: a trip that is no
    // longer open is left alone, and a new one is posted instead. The price
    // of a full truck is written again, so the demo always has one.
    const { error: updateError } = await supabase
      .from('trips')
      .update({ full_truck_price: DEMO_FULL_TRUCK_PRICE })
      .eq('id', (existing ?? [])[0].id)

    if (updateError) {
      fail(`Could not set the price of the demo trip: ${updateError.message}`)
    }

    return
  }

  const departsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000)
  departsAt.setUTCHours(8, 0, 0, 0)

  const { error } = await supabase.from('trips').insert({
    truck_id: truckId,
    origin: 'Lagos',
    destination: 'Kano',
    via_states: [],
    departs_at: departsAt.toISOString(),
    remaining_capacity_kg: DEMO_TRUCK_CAPACITY_KG,
    full_truck_price: DEMO_FULL_TRUCK_PRICE,
    status: 'open',
  })

  if (error) {
    fail(`Could not create the demo trip: ${error.message}`)
  }
}

// The open load of the demo farmer: 1,200 kg of fresh produce from Lagos to
// Kano, due in six days.
async function ensureLoad(
  supabase: AdminClient,
  farmerId: string,
): Promise<void> {
  const { data: existing, error: lookupError } = await supabase
    .from('loads')
    .select('id')
    .eq('farmer_id', farmerId)
    .eq('description', 'Demo load: 1,200 kg of fresh produce')
    .eq('status', 'open')
    .limit(1)

  if (lookupError) {
    fail(`Could not read the demo load: ${lookupError.message}`)
  }

  if ((existing ?? []).length > 0) return

  const deadline = new Date(Date.now() + 6 * 24 * 60 * 60 * 1000)
  deadline.setUTCHours(18, 0, 0, 0)

  const { error } = await supabase.from('loads').insert({
    farmer_id: farmerId,
    load_type_id: 'fresh_produce',
    description: 'Demo load: 1,200 kg of fresh produce',
    weight_kg: 1200,
    origin: 'Lagos',
    destination: 'Kano',
    deadline: deadline.toISOString(),
    status: 'open',
  })

  if (error) {
    fail(`Could not create the demo load: ${error.message}`)
  }
}

async function main() {
  const envLocal = readEnvFile(join(projectRoot, '.env.local'))

  const projectUrl = envLocal.NEXT_PUBLIC_SUPABASE_URL

  if (!projectUrl) {
    fail(
      'NEXT_PUBLIC_SUPABASE_URL is not in .env.local. The demo data is only ever written to the project of .env.local.',
    )
  }

  // The URL may not be pointed at another project than the one in
  // .env.local, not even by an environment variable.
  const overrideUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  if (overrideUrl && overrideUrl !== projectUrl) {
    fail(
      'The Supabase URL of the environment is not the one of .env.local. Refusing to seed another project.',
    )
  }

  const projectRef = projectRefFromUrl(projectUrl)

  if (!projectRef) {
    fail(
      `The Supabase URL of .env.local does not look like a Supabase project (${projectUrl}). Refusing to run.`,
    )
  }

  const serviceRoleKey = envLocal.SUPABASE_SERVICE_ROLE_KEY

  if (!serviceRoleKey) {
    fail(
      'SUPABASE_SERVICE_ROLE_KEY is not in .env.local. The demo accounts cannot be created without it.',
    )
  }

  // A key of another project would write the demo data into the wrong
  // database, so it is refused here.
  const keyRef = projectRefFromKey(serviceRoleKey)

  if (keyRef && keyRef !== projectRef) {
    fail(
      `The service-role key belongs to the project ${keyRef}, not to ${projectRef}. Refusing to run.`,
    )
  }

  const password = process.env.DEMO_PASSWORD ?? envLocal.DEMO_PASSWORD

  if (!password || password.length < 8) {
    fail(
      'DEMO_PASSWORD is not set (or is shorter than eight characters). The demo accounts need a password.',
    )
  }

  const supabase = createClient<any, 'public', any>(projectUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })

  // The script talks to the project of .env.local and to nothing else.
  const { error: pingError } = await supabase
    .from('load_types')
    .select('id')
    .limit(1)

  if (pingError) {
    fail(
      `Could not reach the Supabase project of .env.local: ${pingError.message}. Check the URL, the service-role key and that the migrations are applied.`,
    )
  }

  console.log(`Seeding the demo accounts in ${projectUrl}`)

  const farmer = await ensureUser(supabase, DEMO_FARMER, password)
  await ensureProfile(supabase, farmer.id, DEMO_FARMER)
  await ensureLoad(supabase, farmer.id)

  const owner = await ensureUser(supabase, DEMO_OWNER, password)
  await ensureProfile(supabase, owner.id, DEMO_OWNER)
  const truckId = await ensureTruck(supabase, owner.id)
  await ensureTrip(supabase, truckId)

  console.log('The demo accounts are ready:')
  console.log(`  farmer:    ${DEMO_FARMER.email} (${DEMO_FARMER.fullName})`)
  console.log(`  truck owner: ${DEMO_OWNER.email} (${DEMO_OWNER.fullName})`)
  console.log(`  truck:     ${DEMO_PLATE}, ${DEMO_TRUCK_CAPACITY_KG} kg`)
  console.log('  trip:      Lagos to Kano, leaving in two days')
  console.log(
    `  full-truck price: ${DEMO_FULL_TRUCK_PRICE} naira for the whole route`,
  )
  console.log('  load:      1,200 kg of fresh produce, Lagos to Kano')
  console.log('The password is the one in DEMO_PASSWORD. It was not printed.')
}

main().catch((error) => {
  console.error(
    `Could not seed the demo accounts: ${
      error instanceof Error ? error.message : 'unknown error'
    }`,
  )
  process.exit(1)
})
