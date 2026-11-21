// Sample data for the public demo: a farmer load, the trucks around it and the
// loads a truck owner sees. Every date is an offset from the moment the demo
// starts, so the demo never shows a date in the past and never needs a
// database.

import type {
  CompatibilityPair,
  MatchLoad,
  MatchTrip,
  TripDriver,
} from '@/lib/matching/engine'
import { quoteForLoad } from '@/lib/pricing/quote'

// The load types the demo offers, the same ones the database is seeded with.
export const DEMO_LOAD_TYPES: { id: string; name: string }[] = [
  { id: 'fresh_produce', name: 'Fresh Produce' },
  { id: 'livestock', name: 'Livestock' },
  { id: 'dry_grains', name: 'Dry Grains' },
  { id: 'chemicals', name: 'Chemicals' },
]

// Only fresh produce and dry grains may share a truck.
export const DEMO_COMPATIBILITY: CompatibilityPair[] = [
  { type_a: 'fresh_produce', type_b: 'dry_grains' },
]

// A load that is already booked on a trip of the demo: the truck owner sees
// what it brings in and the farmer sees that the truck is not empty.
export type DemoCoLoad = {
  id: string
  load_type_id: string
  weight_kg: number
  origin: string
  destination: string
  // The share of the full-truck price this load pays.
  price: number
}

export type DemoData = {
  load: MatchLoad
  trips: MatchTrip[]
  ownerTrip: MatchTrip
  ownerLoads: MatchLoad[]
  // The loads that already share the best truck of the farmer.
  coLoads: DemoCoLoad[]
  // The loads that already share the trip of the truck owner.
  ownerCoLoads: DemoCoLoad[]
  // The farmer the visitor plays on the farmer side of the demo.
  farmerProfile: DemoFarmerProfile
  // The full driver profile of the truck owner, with the numbers a proper
  // dashboard shows.
  ownerDriver: DemoDriverProfile
  compatibility: CompatibilityPair[]
}

// The farmer card of the demo, plus the few numbers the farmer dashboard
// shows around it.
export type DemoFarmerProfile = {
  id: string
  name: string
  phone: string
  avatar_url: string
  bio: string
  farm_name: string
  home_base: string
  loads_posted: number
  deliveries_completed: number
  member_since: string
}

// The driver card of the demo, plus the few numbers the truck owner
// dashboard shows around it.
export type DemoDriverProfile = TripDriver & {
  rating: number
  trips_completed: number
  years_experience: number
  home_base: string
}

const MS_PER_MINUTE = 60 * 1000
const MS_PER_HOUR = 60 * MS_PER_MINUTE
const MS_PER_DAY = 24 * MS_PER_HOUR

// A timestamp a number of days from now, at a fixed hour of the day, so the
// sample data is stable no matter when or where the demo is opened.
function daysFromNow(now: Date, days: number, hour = 8): string {
  const date = new Date(now.getTime())
  date.setUTCHours(hour, 0, 0, 0)
  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString()
}

// The full profile of the farmer the visitor plays in the demo.
const DEMO_FARMER_PROFILE: DemoFarmerProfile = {
  id: 'demo-farmer',
  name: 'Aisha Bello',
  phone: '+234 802 555 0201',
  avatar_url: '/demo-farmer.svg',
  bio: 'Grows tomatoes, peppers and grains around Kano. Ships to Lagos and Ibadan most weeks.',
  farm_name: 'Bello Family Farms',
  home_base: 'Kano',
  loads_posted: 46,
  deliveries_completed: 41,
  member_since: '2021',
}

// The full profile of the driver the truck owner plays in the demo.
const DEMO_OWNER_DRIVER: DemoDriverProfile = {
  id: 'demo-driver-owner',
  name: 'Musa Abdullahi',
  phone: '+234 803 555 0101',
  avatar_url: '/demo-driver.svg',
  bio: '12 years on the Lagos to Kano route. Keeps fresh produce cool and the load secure.',
  truck_plate: 'KAN-482-XY',
  rating: 4.9,
  trips_completed: 128,
  years_experience: 12,
  home_base: 'Kano',
}

// The demo driver of every truck, keyed by the truck id. The photo is a
// shipped sample image, so the demo needs no upload and no database.
const DEMO_DRIVERS: Record<string, TripDriver> = {
  'demo-truck-direct': {
    id: 'demo-driver-direct',
    name: 'Adebayo Ogunlesi',
    phone: '+234 803 555 0108',
    avatar_url: '/demo-driver.svg',
    bio: 'Long-haul driver on the Lagos to Kano road. Carries produce and dry grains.',
    truck_plate: 'LAG-482-XY',
  },
  'demo-truck-via': {
    id: 'demo-driver-via',
    name: 'Nnamdi Okafor',
    phone: '+234 806 555 0102',
    avatar_url: '/demo-driver.svg',
    bio: 'Runs the Ibadan to Jos corridor and picks up loads along the way.',
    truck_plate: 'OYO-311-AB',
  },
  'demo-truck-livestock': {
    id: 'demo-driver-livestock',
    name: 'Ibrahim Sani',
    phone: '+234 807 555 0103',
    avatar_url: '/demo-driver.svg',
    bio: 'Specialises in livestock and farm loads across the north.',
    truck_plate: 'KAD-907-QR',
  },
  'demo-truck-wrong-type': {
    id: 'demo-driver-wrong-type',
    name: 'Emeka Nwosu',
    phone: '+234 809 555 0104',
    avatar_url: '/demo-driver.svg',
    bio: 'Dry goods only, no mixing.',
    truck_plate: 'LAG-118-MK',
  },
  'demo-truck-small': {
    id: 'demo-driver-small',
    name: 'Segun Adeyemi',
    phone: '+234 802 555 0105',
    avatar_url: '/demo-driver.svg',
    bio: 'Small van for short runs around Lagos.',
    truck_plate: 'LAG-226-TT',
  },
  'demo-truck-backwards': {
    id: 'demo-driver-backwards',
    name: 'Bala Yusuf',
    phone: '+234 805 555 0106',
    avatar_url: '/demo-driver.svg',
    bio: 'Kano to Lagos, most weeks.',
    truck_plate: 'KAN-550-ZZ',
  },
  'demo-truck-late': {
    id: 'demo-driver-late',
    name: 'Peter Eze',
    phone: '+234 808 555 0107',
    avatar_url: '/demo-driver.svg',
    bio: 'Long-haul hauler with a flexible schedule.',
    truck_plate: 'ENU-604-KJ',
  },
  'demo-owner-truck': DEMO_OWNER_DRIVER,
}

// Builds the whole sample world of the demo: the load of the farmer, the
// seven trucks around it (one for every way a match can go) and the trip and
// the loads of the truck owner.
export function buildDemoData(now: Date): DemoData {
  const load: MatchLoad = {
    id: 'demo-load-produce',
    load_type_id: 'fresh_produce',
    weight_kg: 1200,
    origin: 'Lagos',
    destination: 'Kano',
    deadline: daysFromNow(now, 6, 18),
  }

  const tripSeeds: MatchTrip[] = [
    {
      // The perfect match: the same route, enough space, leaves in time.
      id: 'demo-trip-direct',
      truck_id: 'demo-truck-direct',
      origin: 'Lagos',
      destination: 'Kano',
      via_states: [],
      departs_at: daysFromNow(now, 2),
      remaining_capacity_kg: 5000,
      truck_load_type_ids: ['fresh_produce', 'dry_grains'],
      accepted_load_type_ids: ['dry_grains'],
      full_truck_price: 150000,
      truck_capacity_kg: 10000,
    },
    {
      // A pass-through match: the truck picks up on the way.
      id: 'demo-trip-via',
      truck_id: 'demo-truck-via',
      origin: 'Ibadan',
      destination: 'Jos',
      via_states: ['Lagos', 'Kano'],
      departs_at: daysFromNow(now, 3),
      remaining_capacity_kg: 6000,
      truck_load_type_ids: ['fresh_produce'],
      accepted_load_type_ids: [],
      full_truck_price: 120000,
      truck_capacity_kg: 6000,
    },
    {
      // The truck never carries fresh produce.
      id: 'demo-trip-wrong-type',
      truck_id: 'demo-truck-wrong-type',
      origin: 'Lagos',
      destination: 'Kano',
      via_states: [],
      departs_at: daysFromNow(now, 1),
      remaining_capacity_kg: 9000,
      truck_load_type_ids: ['dry_grains'],
      accepted_load_type_ids: [],
      full_truck_price: 100000,
      truck_capacity_kg: 9000,
    },
    {
      // The truck is too small for the load.
      id: 'demo-trip-small',
      truck_id: 'demo-truck-small',
      origin: 'Lagos',
      destination: 'Kano',
      via_states: [],
      departs_at: daysFromNow(now, 2),
      remaining_capacity_kg: 800,
      truck_load_type_ids: ['fresh_produce'],
      accepted_load_type_ids: [],
      full_truck_price: 60000,
      truck_capacity_kg: 800,
    },
    {
      // The truck travels the other way.
      id: 'demo-trip-backwards',
      truck_id: 'demo-truck-backwards',
      origin: 'Kano',
      destination: 'Lagos',
      via_states: [],
      departs_at: daysFromNow(now, 2),
      remaining_capacity_kg: 9000,
      truck_load_type_ids: ['fresh_produce'],
      accepted_load_type_ids: [],
      full_truck_price: 100000,
      truck_capacity_kg: 9000,
    },
    {
      // The truck leaves after the load has to be delivered.
      id: 'demo-trip-late',
      truck_id: 'demo-truck-late',
      origin: 'Lagos',
      destination: 'Kano',
      via_states: [],
      departs_at: daysFromNow(now, 9),
      remaining_capacity_kg: 9000,
      truck_load_type_ids: ['fresh_produce'],
      accepted_load_type_ids: [],
      full_truck_price: 100000,
      truck_capacity_kg: 9000,
    },
    {
      // The truck already carries livestock, which cannot travel with produce.
      id: 'demo-trip-livestock',
      truck_id: 'demo-truck-livestock',
      origin: 'Lagos',
      destination: 'Kano',
      via_states: [],
      departs_at: daysFromNow(now, 2),
      remaining_capacity_kg: 9000,
      truck_load_type_ids: ['fresh_produce', 'livestock'],
      accepted_load_type_ids: ['livestock'],
      full_truck_price: 100000,
      truck_capacity_kg: 9000,
    },
  ]

  const trips = tripSeeds.map((trip) => ({
    ...trip,
    driver: DEMO_DRIVERS[trip.truck_id] ?? null,
  }))

  // The trip of the truck owner: Lagos to Kano, carrying dry grains already.
  const ownerTrip: MatchTrip = {
    id: 'demo-owner-trip',
    truck_id: 'demo-owner-truck',
    origin: 'Lagos',
    destination: 'Kano',
    via_states: [],
    departs_at: daysFromNow(now, 2),
    remaining_capacity_kg: 5000,
    truck_load_type_ids: ['fresh_produce', 'dry_grains'],
    accepted_load_type_ids: ['dry_grains'],
    full_truck_price: 120000,
    truck_capacity_kg: 6000,
    driver: DEMO_DRIVERS['demo-owner-truck'] ?? null,
  }

  // The loads the truck owner looks at: one fits, every other one does not.
  const ownerLoads: MatchLoad[] = [
    {
      id: 'demo-owner-load-produce',
      load_type_id: 'fresh_produce',
      weight_kg: 1500,
      origin: 'Lagos',
      destination: 'Kano',
      deadline: daysFromNow(now, 6, 18),
    },
    {
      id: 'demo-owner-load-livestock',
      load_type_id: 'livestock',
      weight_kg: 900,
      origin: 'Lagos',
      destination: 'Kano',
      deadline: daysFromNow(now, 6, 18),
    },
    {
      id: 'demo-owner-load-heavy',
      load_type_id: 'dry_grains',
      weight_kg: 6000,
      origin: 'Lagos',
      destination: 'Kano',
      deadline: daysFromNow(now, 6, 18),
    },
    {
      id: 'demo-owner-load-other-destination',
      load_type_id: 'fresh_produce',
      weight_kg: 800,
      origin: 'Lagos',
      destination: 'Jos',
      deadline: daysFromNow(now, 6, 18),
    },
    {
      id: 'demo-owner-load-late',
      load_type_id: 'dry_grains',
      weight_kg: 900,
      origin: 'Lagos',
      destination: 'Kano',
      deadline: daysFromNow(now, 1, 18),
    },
  ]

  // The loads that already share the best truck of the farmer, and the load
  // that already shares the trip of the truck owner. Their share of the
  // price is worked out with the same module the app uses.
  const coLoads = buildCoLoads(
    trips[0],
    [
      {
        id: 'demo-coload-1',
        load_type_id: 'dry_grains',
        weight_kg: 2000,
        origin: 'Lagos',
        destination: 'Kano',
      },
      {
        id: 'demo-coload-2',
        load_type_id: 'dry_grains',
        weight_kg: 1500,
        origin: 'Lagos',
        destination: 'Kano',
      },
      {
        id: 'demo-coload-3',
        load_type_id: 'dry_grains',
        weight_kg: 1500,
        origin: 'Lagos',
        destination: 'Kano',
      },
    ],
  )

  const ownerCoLoads = buildCoLoads(ownerTrip, [
    {
      id: 'demo-owner-coload-1',
      load_type_id: 'dry_grains',
      weight_kg: 1000,
      origin: 'Lagos',
      destination: 'Kano',
    },
  ])

  return {
    load,
    trips,
    ownerTrip,
    ownerLoads,
    coLoads,
    ownerCoLoads,
    farmerProfile: DEMO_FARMER_PROFILE,
    ownerDriver: DEMO_OWNER_DRIVER,
    compatibility: DEMO_COMPATIBILITY,
  }
}

// The loads that are already booked on a trip, each with the share of the
// full-truck price it brings in.
function buildCoLoads(
  trip: MatchTrip,
  loads: Omit<DemoCoLoad, 'price'>[],
): DemoCoLoad[] {
  return loads.map((load) => {
    const quote = quoteForLoad(load, trip)

    return { ...load, price: quote?.quote.quote ?? 0 }
  })
}
