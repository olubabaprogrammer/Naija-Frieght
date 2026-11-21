// Server actions for truck owners: posting a trip with one of their trucks and cancelling a trip.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import {
  databaseErrorMessage,
  isNigerianState,
  parseDateTimeInput,
  parsePositiveNumber,
} from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { createClient } from '@/lib/supabase/server'

export async function postTrip(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('truck_owner')
  const supabase = await createClient()

  const truckId = String(formData.get('truck_id') ?? '').trim()
  const origin = String(formData.get('origin') ?? '').trim()
  const destination = String(formData.get('destination') ?? '').trim()
  const departsAt = parseDateTimeInput(
    String(formData.get('departs_at') ?? ''),
  )
  const viaStates = formData
    .getAll('via_states')
    .map((value) => String(value).trim())
    .filter(Boolean)

  // The price of the whole route with a full truck. It is optional: a trip
  // without one keeps the old behaviour, where the farmer offers a price and
  // the truck owner agrees it.
  const fullTruckPriceRaw = String(formData.get('full_truck_price') ?? '').trim()
  const fullTruckPrice =
    fullTruckPriceRaw === '' ? null : parsePositiveNumber(fullTruckPriceRaw)

  if (!truckId) {
    return { error: 'Choose one of your trucks for the trip.' }
  }

  if (fullTruckPriceRaw !== '' && fullTruckPrice === null) {
    return { error: 'The full-truck price must be a positive number of naira.' }
  }

  if (!isNigerianState(origin)) {
    return { error: 'Choose a valid origin state.' }
  }

  if (!isNigerianState(destination)) {
    return { error: 'Choose a valid destination state.' }
  }

  if (origin === destination) {
    return { error: 'The origin and destination must be different.' }
  }

  for (const viaState of viaStates) {
    if (!isNigerianState(viaState)) {
      return { error: `"${viaState}" is not a valid state.` }
    }

    if (viaState === origin || viaState === destination) {
      return {
        error: 'The states passed through must differ from the origin and the destination.',
      }
    }
  }

  if (new Set(viaStates).size !== viaStates.length) {
    return { error: 'The states passed through must all be different.' }
  }

  if (!departsAt) {
    return { error: 'Enter a valid departure date and time.' }
  }

  if (departsAt.getTime() <= Date.now()) {
    return { error: 'The departure must be in the future.' }
  }

  const { data: trucks, error: truckError } = await supabase
    .from('trucks')
    .select('id, capacity_kg')
    .eq('id', truckId)
    .eq('owner_id', user.id)

  if (truckError) {
    return {
      error: databaseErrorMessage(truckError, {
        table: 'trucks',
        action: 'read',
      }),
    }
  }

  const truck = (trucks ?? [])[0]
  if (!truck) {
    return { error: 'That truck does not belong to you.' }
  }

  const { error } = await supabase.from('trips').insert({
    truck_id: truck.id,
    origin,
    destination,
    via_states: viaStates,
    departs_at: departsAt.toISOString(),
    remaining_capacity_kg: truck.capacity_kg,
    full_truck_price: fullTruckPrice,
    status: 'open',
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'insert',
      }),
    }
  }

  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/trips')

  return {
    error: null,
    message: `Trip from ${origin} to ${destination} posted.`,
  }
}

export async function cancelTrip(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('truck_owner')
  const tripId = String(formData.get('trip_id') ?? '').trim()

  if (!tripId) {
    return { error: 'No trip was selected.' }
  }

  const supabase = await createClient()
  const { data: trips, error: lookupError } = await supabase
    .from('trips')
    .select('id, truck_id')
    .eq('id', tripId)

  if (lookupError) {
    return {
      error: databaseErrorMessage(lookupError, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  const trip = (trips ?? [])[0]
  if (!trip) {
    return { error: 'That trip was not found.' }
  }

  const { data: trucks } = await supabase
    .from('trucks')
    .select('id')
    .eq('id', trip.truck_id)
    .eq('owner_id', user.id)

  if ((trucks ?? []).length === 0) {
    return { error: 'That trip does not belong to you.' }
  }

  const { error } = await supabase
    .from('trips')
    .update({ status: 'cancelled' })
    .eq('id', tripId)

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'trips',
        action: 'update',
      }),
    }
  }

  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/trips')

  return { error: null, message: 'Trip cancelled.' }
}
