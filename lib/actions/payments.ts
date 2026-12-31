// Server action for payments: a farmer pays Paystack for a booked load.

'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { initializeTransaction, toKobo } from '@/lib/payments/paystack'
import { buildReference } from '@/lib/payments/reference'
import { createClient } from '@/lib/supabase/server'
import { getAdminClient } from '@/lib/supabase/admin'

// The public address of this app, used for the Paystack callback.
function getAppUrl(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL

  if (!appUrl) {
    throw new Error(
      'NEXT_PUBLIC_APP_URL is not set. Add it to .env.local to enable payments.',
    )
  }

  return appUrl.replace(/\/+$/, '')
}

// Starts a payment for an accepted match and sends the farmer to Paystack.
//
// The amount is read from the agreed_price in the database, never from the
// browser, so a farmer cannot pay a different amount than the one that was
// agreed with the truck owner.
export async function startPayment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { user } = await requireProfile('farmer')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()

  if (!matchId) {
    return { error: 'No request was selected.' }
  }

  const { data: matches, error: matchError } = await supabase
    .from('matches')
    .select(
      'id, status, agreed_price, load_id, loads!inner(farmer_id, load_type_id, origin, destination)',
    )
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

  if (!matches) {
    return { error: 'That request was not found.' }
  }

  const match = matches as unknown as {
    id: string
    status: string
    agreed_price: number | null
    load_id: string
    loads: { farmer_id: string; load_type_id: string; origin: string; destination: string }
  }

  // The farmer must own the load behind the match.
  if (match.loads.farmer_id !== user.id) {
    return { error: 'Only the farmer who owns this load can pay for it.' }
  }

  if (match.status !== 'accepted') {
    return {
      error: `This request has not been accepted yet (${match.status}).`,
    }
  }

  if (match.agreed_price === null || Number(match.agreed_price) <= 0) {
    return {
      error: 'There is no agreed price on this request yet, so there is nothing to pay.',
    }
  }

  // The amount always comes from the database.
  let amountKobo: number
  try {
    amountKobo = toKobo(Number(match.agreed_price))
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'The agreed price is not a valid amount.',
    }
  }

  const admin = getAdminClient()

  // A payment that already exists for this match decides what happens next:
  // a paid one is finished, a pending one is taken up again with a new
  // reference so Paystack never sees the same reference twice.
  const { data: existing, error: existingError } = await admin
    .from('payments')
    .select('id, status, payout_status')
    .eq('match_id', matchId)
    .maybeSingle()

  if (existingError) {
    return {
      error: databaseErrorMessage(existingError, {
        table: 'payments',
        action: 'read',
      }),
    }
  }

  const existingPayment = (existing ?? null) as {
    id: string
    status: string
    payout_status: string
  } | null

  if (existingPayment?.status === 'paid') {
    return { error: 'This request has already been paid for.' }
  }

  if (existingPayment && existingPayment.payout_status !== 'held') {
    return {
      error: `The payment for this request was closed (${existingPayment.payout_status}), so it cannot be paid again.`,
    }
  }

  const reference = buildReference(matchId)

  if (existingPayment) {
    // The pending payment is taken up again with a new reference, because
    // Paystack will not accept the same reference twice. The amount is
    // written again as well, so the row always says what was asked for.
    //
    // The webhook may mark the row as paid at this very moment, so a paid row
    // is never written over.
    const { data: updated, error: updateError } = await admin
      .from('payments')
      .update({ reference, amount_kobo: amountKobo, status: 'pending' })
      .eq('id', existingPayment.id)
      .neq('status', 'paid')
      .select('id')

    if (updateError) {
      return {
        error: databaseErrorMessage(updateError, {
          table: 'payments',
          action: 'update',
        }),
      }
    }

    if (!updated?.length) {
      return { error: 'This request has already been paid for.' }
    }
  } else {
    const { error: insertError } = await admin.from('payments').insert({
      match_id: matchId,
      payer_id: user.id,
      amount_kobo: amountKobo,
      currency: 'NGN',
      reference,
      status: 'pending',
      payout_status: 'held',
    })

    if (insertError) {
      return {
        error: databaseErrorMessage(insertError, {
          table: 'payments',
          action: 'insert',
        }),
      }
    }
  }

  let authorizationUrl: string | undefined

  try {
    const result = await initializeTransaction({
      email: user.email ?? '',
      amountKobo,
      reference,
      callbackUrl: `${getAppUrl()}/payments/callback`,
      metadata: {
        match_id: matchId,
        load_id: match.load_id,
        load_type: match.loads.load_type_id,
        route: `${match.loads.origin} to ${match.loads.destination}`,
      },
    })

    authorizationUrl = result.data?.authorization_url
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Paystack could not start the payment.'

    return { error: `Could not start the payment: ${message}` }
  }

  if (!authorizationUrl) {
    return {
      error: 'Paystack did not return a payment page. Please try again.',
    }
  }

  // Only Paystack's own checkout may be sent to, so the address Paystack
  // returned cannot be used to send the farmer somewhere else.
  if (!authorizationUrl.startsWith('https://checkout.paystack.com/')) {
    return {
      error: 'Paystack did not return a valid payment page. Please try again.',
    }
  }

  // The farmer is leaving for Paystack, so the dashboard is read fresh when
  // they come back.
  revalidatePath('/farmer')
  revalidatePath('/farmer/requests')
  revalidatePath('/farmer/shipments')
  revalidatePath('/truck-owner')

  // Sending the farmer to Paystack leaves the app, so this is a full page
  // navigation to their checkout.
  redirect(authorizationUrl)
}
