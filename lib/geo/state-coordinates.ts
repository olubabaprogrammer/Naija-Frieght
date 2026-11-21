// The coordinates of the capital of every Nigerian state and of the Federal Capital Territory, so a route can be drawn on a map without a geocoding service.

import { type NigerianState } from '@/lib/constants'

export type Coordinates = {
  lat: number
  lon: number
}

// The capital of every state, with the coordinates the OpenStreetMap tiles
// use. The table is typed by NIGERIAN_STATES, so a state that is added to the
// list without a coordinate is a build error.
export const STATE_COORDINATES: Record<NigerianState, Coordinates> = {
  Abia: { lat: 7.4898, lon: 7.5264 },
  Adamawa: { lat: 9.0059, lon: 12.5053 },
  'Akwa Ibom': { lat: 5.0378, lon: 7.8028 },
  Anambra: { lat: 6.1675, lon: 7.3913 },
  Bauchi: { lat: 10.3157, lon: 9.8403 },
  Bayelsa: { lat: 4.9267, lon: 6.2676 },
  Benue: { lat: 7.7341, lon: 8.5213 },
  Borno: { lat: 11.8311, lon: 13.151 },
  'Cross River': { lat: 4.9757, lon: 8.3417 },
  Delta: { lat: 6.1988, lon: 6.7297 },
  Ebonyi: { lat: 6.3244, lon: 8.1121 },
  Edo: { lat: 6.335, lon: 5.6037 },
  Ekiti: { lat: 7.63, lon: 5.22 },
  Enugu: { lat: 6.4584, lon: 7.5464 },
  'FCT - Abuja': { lat: 9.0765, lon: 7.3986 },
  Gombe: { lat: 10.2867, lon: 11.3683 },
  Imo: { lat: 5.4836, lon: 7.0334 },
  Jigawa: { lat: 11.7, lon: 9.35 },
  Kaduna: { lat: 10.5222, lon: 7.4383 },
  Kano: { lat: 12.0022, lon: 8.592 },
  Katsina: { lat: 12.9908, lon: 7.6018 },
  Kebbi: { lat: 12.48, lon: 4.2 },
  Kogi: { lat: 7.8, lon: 5.0667 },
  Kwara: { lat: 8.4966, lon: 4.5421 },
  Lagos: { lat: 6.5244, lon: 3.3792 },
  Nasarawa: { lat: 9.5, lon: 6.75 },
  Niger: { lat: 9.5139, lon: 6.5026 },
  Ogun: { lat: 7.1475, lon: 3.3619 },
  Ondo: { lat: 7.25, lon: 5.195 },
  Osun: { lat: 7.7828, lon: 4.5678 },
  Oyo: { lat: 7.3775, lon: 3.947 },
  Plateau: { lat: 9.8965, lon: 8.8583 },
  Rivers: { lat: 4.8156, lon: 7.0498 },
  Sokoto: { lat: 13.0059, lon: 5.2476 },
  Taraba: { lat: 8.893, lon: 11.36 },
  Yobe: { lat: 11.75, lon: 12.2 },
  Zamfara: { lat: 12.2, lon: 6.75 },
}

// The cities that are used instead of a state name, mapped to the state they
// belong to. The demo and the old demo accounts use them.
export const CITY_ALIASES: Record<string, NigerianState> = {
  Abuja: 'FCT - Abuja',
  'Abuja FCT': 'FCT - Abuja',
  Ibadan: 'Oyo',
  Jos: 'Plateau',
  'Port Harcourt': 'Rivers',
  'Benin City': 'Edo',
  'Maiduguri': 'Borno',
  'Akure': 'Ondo',
  'Ilorin': 'Kwara',
  'Oshogbo': 'Osun',
  'Enugu City': 'Enugu',
  'Umuahia': 'Abia',
  'Calabar': 'Cross River',
  'Ado Ekiti': 'Ekiti',
  'Abakaliki': 'Ebonyi',
  'Awka': 'Anambra',
  'Makurdi': 'Benue',
  'Yenagoa': 'Bayelsa',
  'Lokoja': 'Kogi',
  'Dutse': 'Jigawa',
  'Gusau': 'Zamfara',
  'Birnin Kebbi': 'Kebbi',
  'Jalingo': 'Taraba',
  'Damaturu': 'Yobe',
  'Lafia': 'Nasarawa',
  'Minna': 'Niger',
  'Abeokuta': 'Ogun',
  'Asaba': 'Delta',
  'Uyo': 'Akwa Ibom',
  'Yola': 'Adamawa',
}

// The coordinates of a place: a state, a city of the alias table, or null
// when the place is not known.
export function coordinatesFor(place: string | null | undefined): Coordinates | null {
  const trimmed = (place ?? '').trim()

  if (trimmed.length === 0) return null

  const direct = STATE_COORDINATES[trimmed as NigerianState]

  if (direct) return direct

  const alias = CITY_ALIASES[trimmed]

  if (alias) return STATE_COORDINATES[alias]

  const lower = trimmed.toLowerCase()

  for (const [city, state] of Object.entries(CITY_ALIASES)) {
    if (city.toLowerCase() === lower) return STATE_COORDINATES[state]
  }

  return null
}

// Are the coordinates inside Nigeria? Used by the tests and as a guard for
// the values that come from outside.
export function isInsideNigeria(coordinates: Coordinates): boolean {
  return (
    coordinates.lat >= 4.2 &&
    coordinates.lat <= 14.1 &&
    coordinates.lon >= 2.6 &&
    coordinates.lon <= 14.9
  )
}
