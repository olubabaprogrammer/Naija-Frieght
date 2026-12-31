// Server actions for matching: a farmer requests a truck, a truck owner accepts or declines a request.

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
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import { quoteForLoad, type MatchQuote } from '@/lib/pricing/quote'
import { createClient } from '@/lib/supabase/server'

export async function requestMatch(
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
    label: 'The offered price',
  })
  const price = priceResult.ok ? priceResult.value : null

  if (!loadId) {
    return { error: 'No load was selected.' }
  }

  if (!tripId) {
    return { error: 'No truck was selected.' }
  }

  if (!priceResult.ok) {
    return { error: priceResult.error }
  }

  const { data: loads, error: loadError } = await supabase
    .from('loads')
    .select('id, status')
    .eq('id', loadId)
    .eq('farmer_id', user.id)

  if (loadError) {
    return {
      error: databaseErrorMessage(loadError, {
        table: 'loads',
        action: 'read',
      }),
    }
  }

  const load = (loads ?? [])[0]
  if (!load) {
    return { error: 'That load was not found.' }
  }

  if (load.status !== 'open') {
    return { error: `That load is no longer open (${load.status}).` }
  }

  const { data: trips, error: tripError } = await supabase
    .from('trips')
    .select('id, status')
    .eq('id', tripId)
    .eq('status', 'open')

  if (tripError) {
    return {
      error: databaseErrorMessage(tripError, {
        table: 'trips',
        action: 'read',
      }),
    }
  }

  if ((trips ?? []).length === 0) {
    return { error: 'That trip is no longer open.' }
  }

  // A request that is still live blocks a second one for the same truck. A
  // declined request does not, so the farmer can ask again.
  const { data: existing, error: existingError } = await supabase
    .from('matches')
    .select('id, status')
    .eq('load_id', loadId)
    .eq('trip_id', tripId)
    .in('status', ['pending', 'accepted'])

  if (existingError) {
    return {
      error: databaseErrorMessage(existingError, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  if ((existing ?? []).length > 0) {
    const status = (existing ?? [])[0].status
    return {
      error: `You already requested this truck for this load (${status}).`,
    }
  }

  const { error } = await supabase.from('matches').insert({
    load_id: loadId,
    trip_id: tripId,
    offered_price: price,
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
  revalidatePath('/farmer')
  revalidatePath('/farmer/requests')
  revalidatePath(`/farmer/loads/${loadId}`)

  return { error: null, message: 'Request sent to the truck owner.' }
}

export async function acceptMatch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  if (!matchId) {
    return { error: 'No request was selected.' }
  }

  // The truck owner may agree a price for the trip. When they do not, the
  // price the farmer offered is used.
  const priceRaw = String(formData.get('agreed_price') ?? '').trim()
  const priceResult = parseOptionalNumberInRange(priceRaw, {
    min: MIN_PRICE_NAIRA,
    max: MAX_PRICE_NAIRA,
    label: 'The agreed price',
  })
  const price = priceResult.ok ? priceResult.value : null

  if (!priceResult.ok) {
    return { error: priceResult.error }
  }

  // A trip with a full-truck price has a system quote: the price is worked
  // out from the values in the database, so it cannot be typed and it cannot
  // be above the price of the whole truck. The quote is worked out again
  // here, at the moment of the acceptance, and not taken from the browser.
  const quoteResult = await readQuote(supabase, matchId)

  if (quoteResult.error) {
    return { error: quoteResult.error }
  }

  const quote = quoteResult.quote

  if (quote) {
    const { error: priceError } = await supabase.rpc('set_agreed_price', {
      p_match_id: matchId,
      p_agreed_price: quote.quote.quote,
      p_price_breakdown: quote.breakdown,
    })

    if (priceError) {
      return {
        error: databaseErrorMessage(priceError, {
          table: 'matches',
          action: 'agree the price',
        }),
      }
    }
  } else if (price !== null) {
    const { error: priceError } = await supabase.rpc('set_agreed_price', {
      p_match_id: matchId,
      p_agreed_price: price,
      p_price_breakdown: null,
    })

    if (priceError) {
      return {
        error: databaseErrorMessage(priceError, {
          table: 'matches',
          action: 'agree the price',
        }),
      }
    }
  } else {
    // Without a price on either side there is nothing for the farmer to pay,
    // so the request is not accepted.
    const { data: match, error: matchError } = await supabase
      .from('matches')
      .select('id, agreed_price, offered_price')
      .eq('id', matchId)
      .maybeSingle()

    if (matchError) {
      return {
        error: databaseErrorMessage(matchError, {
          table: 'matches',
          action: 'read',
        }),
      }
    }

    if (!match) {
      return { error: 'That request was not found.' }
    }

    if (match.agreed_price === null && match.offered_price === null) {
      return {
        error:
          'Agree a price with the farmer before accepting, otherwise there is nothing for the farmer to pay.',
      }
    }
  }

  const { error } = await supabase.rpc('accept_match', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'accept',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/requests')
  revalidatePath('/truck-owner/trips')
  revalidatePath('/farmer')
  revalidatePath('/farmer/requests')

  return { error: null, message: 'Request accepted. The load is now booked.' }
}

export async function declineMatch(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  if (!matchId) {
    return { error: 'No request was selected.' }
  }

  const { error } = await supabase.rpc('decline_match', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'decline',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/requests')
  revalidatePath('/truck-owner/trips')
  revalidatePath('/farmer')
  revalidatePath('/farmer/requests')

  return { error: null, message: 'Request declined.' }
}

// The quote of the load on the trip of a request, worked out from the values
// in the database. It is null when the trip has no full-truck price, which is
// the old behaviour: the farmer offers a price and the owner agrees it.
async function readQuote(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
): Promise<{ quote: MatchQuote | null; error: string | null }> {
  const { data, error } = await supabase
    .from('matches')
    .select(
      'id, trips!inner(origin, destination, via_states, full_truck_price, trucks!inner(capacity_kg)), loads!inner(weight_kg, origin, destination)',
    )
    .eq('id', matchId)
    .maybeSingle()

  if (error) {
    return {
      quote: null,
      error: databaseErrorMessage(error, {
        table: 'matches',
        action: 'read',
      }),
    }
  }

  if (!data) {
    return { quote: null, error: 'That request was not found.' }
  }

  const row = data as unknown as Record<string, unknown>
  const trip = asObject(row.trips)
  const truck = asObject(trip.trucks)
  const load = asObject(row.loads)

  const fullTruckPrice =
    trip.full_truck_price === null || trip.full_truck_price === undefined
      ? null
      : Number(trip.full_truck_price)

  if (fullTruckPrice === null) {
    return { quote: null, error: null }
  }

  const quote = quoteForLoad(
    {
      weight_kg: Number(load.weight_kg ?? 0),
      origin: String(load.origin ?? ''),
      destination: String(load.destination ?? ''),
    },
    {
      origin: String(trip.origin ?? ''),
      destination: String(trip.destination ?? ''),
      via_states: (trip.via_states as string[] | null) ?? [],
      full_truck_price: fullTruckPrice,
      truck_capacity_kg: Number(truck.capacity_kg ?? 0),
    },
  )

  if (!quote) {
    return {
      quote: null,
      error:
        'The route of this trip does not cover this load, so the share of the full-truck price cannot be worked out.',
    }
  }

  return { quote, error: null }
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
