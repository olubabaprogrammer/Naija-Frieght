// Server actions for the marketplace: a farmer requests a truck, a driver
// offers a trip, the farmer accepts or declines an offer, and either side
// cancels a pending request or offer.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import {
  MAX_PRICE_NAIRA,
  MIN_PRICE_NAIRA,
  parseOptionalNumberInRange,
} from '@/lib/forms/number-props'
import { requireProfile } from '@/lib/dashboard'
import { resolveMarketplacePrice } from '@/lib/marketplace/price'
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import {
  getMarketplaceLoad,
  getMarketplaceTrip,
  getMatchBetween,
} from '@/lib/queries/marketplace'
import { createClient } from '@/lib/supabase/server'

const LIVE_STATUSES = ['pending', 'accepted']

export async function requestTruckForLoad(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('farmer')
  const supabase = await createClient()

  const loadId = String(formData.get('load_id') ?? '').trim()
  const tripId = String(formData.get('trip_id') ?? '').trim()
  const priceRaw = String(formData.get('offered_price') ?? '').trim()
  const priceResult = parseOptionalNumberInRange(priceRaw, {
    min: MIN_PRICE_NAIRA,
    max: MAX_PRICE_NAIRA,
    label: 'The price',
  })
  const typedPrice = priceResult.ok ? priceResult.value : null

  if (!loadId) return { error: 'Choose which of your loads this truck is for.' }
  if (!tripId) return { error: 'No truck was selected.' }
  if (!priceResult.ok) return { error: priceResult.error }

  const tripResult = await getMarketplaceTrip(tripId)
  if (tripResult.error) return { error: tripResult.error }
  const trip = tripResult.data

  if (!trip) return { error: 'That truck is no longer open.' }
  if (trip.is_mine) return { error: 'This is your own trip.' }

  const { data: loads, error: loadError } = await supabase
    .from('loads')
    .select('id, status, load_type_id, weight_kg, origin, destination')
    .eq('id', loadId)
    .eq('farmer_id', user.id)

  if (loadError) {
    return {
      error: databaseErrorMessage(loadError, { table: 'loads', action: 'read' }),
    }
  }

  const load = (loads ?? [])[0]

  if (!load) return { error: 'That load was not found.' }
  if (load.status !== 'open') {
    return { error: `That load is no longer open (${load.status}).` }
  }

  const existing = await getMatchBetween(loadId, tripId)
  if (existing.error) return { error: existing.error }

  if (existing.data && LIVE_STATUSES.includes(existing.data.status)) {
    return {
      error: `There is already a live request or offer for this load on this truck (${existing.data.status}).`,
    }
  }

  // The price is worked out from the database values, never taken from the
  // browser: the system quote first, then a typed price with the same cap.
  const price = resolveMarketplacePrice({
    load: {
      weight_kg: Number(load.weight_kg),
      origin: String(load.origin),
      destination: String(load.destination),
    },
    trip: {
      origin: trip.origin,
      destination: trip.destination,
      via_states: trip.via_states,
      full_truck_price: trip.full_truck_price,
      truck_capacity_kg: trip.truck_capacity_kg,
    },
    typedPrice,
  })

  if (!price.ok) return { error: price.error }

  const { error } = await supabase.from('matches').insert({
    load_id: loadId,
    trip_id: tripId,
    offered_price: price.price,
    status: 'pending',
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'insert',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidateMarketplace([`/farmer/loads/${loadId}`, `/marketplace/trucks/${tripId}`])

  return {
    error: null,
    message:
      price.source === 'quote'
        ? 'Request sent at the system price. The truck owner will answer.'
        : 'Request sent to the truck owner.',
  }
}

export async function offerTripForLoad(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')

  const loadId = String(formData.get('load_id') ?? '').trim()
  const tripId = String(formData.get('trip_id') ?? '').trim()
  const priceRaw = String(formData.get('offered_price') ?? '').trim()
  const priceResult = parseOptionalNumberInRange(priceRaw, {
    min: MIN_PRICE_NAIRA,
    max: MAX_PRICE_NAIRA,
    label: 'The price',
  })
  const typedPrice = priceResult.ok ? priceResult.value : null

  if (!loadId) return { error: 'No load was selected.' }
  if (!tripId) return { error: 'Choose which of your trips you want to offer.' }
  if (!priceResult.ok) return { error: priceResult.error }

  const tripResult = await getMarketplaceTrip(tripId)
  if (tripResult.error) return { error: tripResult.error }
  const trip = tripResult.data

  if (!trip) return { error: 'That trip is no longer open.' }
  if (!trip.is_mine) {
    return { error: 'You can only offer one of your own trips.' }
  }

  const loadResult = await getMarketplaceLoad(loadId)
  if (loadResult.error) return { error: loadResult.error }
  const load = loadResult.data

  if (!load) return { error: 'That load is no longer open.' }

  const existing = await getMatchBetween(loadId, tripId)
  if (existing.error) return { error: existing.error }

  if (existing.data && LIVE_STATUSES.includes(existing.data.status)) {
    return {
      error: `There is already a live request or offer for this load on this trip (${existing.data.status}).`,
    }
  }

  const price = resolveMarketplacePrice({
    load: {
      weight_kg: load.weight_kg,
      origin: load.origin,
      destination: load.destination,
    },
    trip: {
      origin: trip.origin,
      destination: trip.destination,
      via_states: trip.via_states,
      full_truck_price: trip.full_truck_price,
      truck_capacity_kg: trip.truck_capacity_kg,
    },
    typedPrice,
  })

  if (!price.ok) return { error: price.error }

  const supabase = await createClient()
  const { error } = await supabase.rpc('offer_trip_for_load', {
    p_trip_id: tripId,
    p_load_id: loadId,
    p_price: price.price,
    p_breakdown: price.breakdown,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'offer the trip',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidateMarketplace([`/marketplace/loads/${loadId}`, `/truck-owner/trips`])

  return {
    error: null,
    message:
      price.source === 'quote'
        ? 'Offer sent at the system price. The farmer will answer.'
        : 'Offer sent to the farmer.',
  }
}

export async function acceptOffer(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('farmer')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  if (!matchId) return { error: 'No offer was selected.' }

  const { error } = await supabase.rpc('accept_offer', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'accept the offer',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidateMarketplace()

  return {
    error: null,
    message: 'Offer accepted. The load is now booked and ready to pay.',
  }
}

export async function declineOffer(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('farmer')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  if (!matchId) return { error: 'No offer was selected.' }

  const { error } = await supabase.rpc('decline_offer', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'decline the offer',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidateMarketplace()

  return { error: null, message: 'Offer declined.' }
}

// A pending request (farmer) or a pending offer (truck owner) can be
// withdrawn. The database delete policy allows it while the match is pending,
// and only for the two participants.
export async function cancelMatch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { profile } = await requireProfile()
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  if (!matchId) return { error: 'No request was selected.' }

  const { data: matches, error: readError } = await supabase
    .from('matches')
    .select('id, status, initiated_by')
    .eq('id', matchId)

  if (readError) {
    return {
      error: databaseErrorMessage(readError, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  const match = (matches ?? [])[0]
  if (!match) return { error: 'That request was not found.' }
  if (match.status !== 'pending') {
    return { error: `That request can no longer be cancelled (${match.status}).` }
  }

  if (profile.role === 'farmer' && match.initiated_by !== 'farmer') {
    return { error: 'This is an offer from a driver. Decline it instead.' }
  }

  if (profile.role === 'truck_owner' && match.initiated_by !== 'truck_owner') {
    return { error: 'This is a farmer request. Accept or decline it instead.' }
  }

  const { error } = await supabase.from('matches').delete().eq('id', matchId)

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'cancel',
      }),
    }
  }

  revalidateMarketplace()

  return { error: null, message: 'Request cancelled.' }
}

function revalidateMarketplace(extra: string[] = []): void {
  const paths = [
    '/marketplace/trucks',
    '/marketplace/loads',
    '/farmer',
    '/farmer/loads',
    '/farmer/requests',
    '/truck-owner',
    '/truck-owner/trips',
    '/truck-owner/requests',
    ...extra,
  ]

  for (const path of paths) {
    revalidatePath(path)
  }
}
