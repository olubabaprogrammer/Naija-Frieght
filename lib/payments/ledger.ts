// Payment ledger: marks a payment as paid once Paystack confirms the money arrived.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'
import { getAdminClient } from '@/lib/supabase/admin'
import type { PaystackTransaction } from '@/lib/payments/paystack'
import { matchIdFromTransaction } from '@/lib/payments/reference'

export type MarkPaidResult = {
  ok: boolean
  error?: string
  paymentId?: string
  reference?: string
  alreadyPaid?: boolean
  // True when the match was already paid through another checkout, so the
  // farmer was charged twice and this second charge has to be refunded.
  duplicateCharge?: boolean
  // True when the reference of the event is not one of our payments at all.
  // That is not a processing failure: the event is simply not ours, so the
  // caller may acknowledge it instead of asking for a retry.
  notFound?: boolean
}

type PaymentRow = {
  id: string
  status: string
  amount_kobo: number
  currency: string
  reference: string
  payer_id: string
}

// The database client is a parameter so the tests can use a fake one.
function resolveClient(client?: SupabaseClient): SupabaseClient {
  return client ?? getAdminClient()
}

// Marks the payment behind a reference as paid. It is idempotent: the same
// event delivered twice leaves the payment exactly as it was, and a payment
// that is already paid is never touched again.
//
// The checks are deliberately strict. The amount Paystack reports has to be
// the amount we asked for, and the currency has to be NGN, so a transaction
// for a different amount can never be used to mark this payment paid.
//
// When the caller is known, it has to be the farmer who paid. The webhook
// has no signed-in caller and leaves that check out.
export async function markPaid(
  reference: string,
  paystackData: PaystackTransaction | undefined,
  client?: SupabaseClient,
  callerId?: string | null,
): Promise<MarkPaidResult> {
  const supabase = resolveClient(client)

  const findPayment = (column: 'reference' | 'match_id', value: string) =>
    supabase
      .from('payments')
      .select('id, status, amount_kobo, currency, reference, payer_id')
      .eq(column, value)
      .maybeSingle()

  let { data: payment, error: lookupError } = await findPayment(
    'reference',
    reference,
  )

  // The reference may belong to an older checkout of the same match.
  if (!payment && !lookupError) {
    const matchId = matchIdFromTransaction(reference, paystackData?.metadata)

    if (matchId) {
      ;({ data: payment, error: lookupError } = await findPayment(
        'match_id',
        matchId,
      ))
    }
  }

  if (lookupError) {
    return {
      ok: false,
      error: `Could not read the payment: ${lookupError.message}`,
    }
  }

  if (!payment) {
    return {
      ok: false,
      notFound: true,
      error: `No payment was found for the reference ${reference}.`,
    }
  }

  const row = payment as unknown as PaymentRow

  // A signed-in user may only confirm their own payment.
  if (callerId && row.payer_id !== callerId) {
    return {
      ok: false,
      error: 'This payment does not belong to you.',
    }
  }

  // Already paid: nothing to do, and the original paid_at is kept.
  if (row.status === 'paid') {
    return {
      ok: true,
      paymentId: row.id,
      reference: row.reference,
      alreadyPaid: true,
      duplicateCharge:
        row.reference !== reference && paystackData?.status === 'success',
    }
  }

  if (!paystackData || paystackData.status !== 'success') {
    return {
      ok: false,
      error: 'Paystack has not confirmed this payment yet.',
    }
  }

  if (Number(paystackData.amount) !== Number(row.amount_kobo)) {
    return {
      ok: false,
      error: `The amount Paystack confirmed does not match the amount due (${paystackData.amount} kobo instead of ${row.amount_kobo} kobo).`,
    }
  }

  if (String(paystackData.currency ?? '').toUpperCase() !== 'NGN') {
    return {
      ok: false,
      error: `The currency Paystack confirmed is not NGN (it is ${paystackData.currency}).`,
    }
  }

  const { data: updated, error: updateError } = await supabase
    .from('payments')
    .update({
      status: 'paid',
      // The reference that was really paid, which a refund will name later.
      reference,
      paid_at: new Date().toISOString(),
      paystack_transaction_id: paystackData.transaction_id
        ? String(paystackData.transaction_id)
        : paystackData.id
          ? String(paystackData.id)
          : null,
    })
    .eq('id', row.id)
    // A card may fail first and succeed on the next try of the same checkout.
    // A refunded payment is also 'failed', but its money is no longer held,
    // so a late event can never bring it back.
    .in('status', ['pending', 'failed'])
    .eq('payout_status', 'held')
    .select('id')

  if (updateError) {
    return {
      ok: false,
      error: `Could not mark the payment as paid: ${updateError.message}`,
    }
  }

  // The write is fenced to an unpaid payment, so an update that touched no
  // row means the payment was no longer waiting to be paid.
  const changed = Array.isArray(updated) ? updated.length : 0
  if (changed === 0) {
    return {
      ok: false,
      error: 'This payment was not waiting to be paid any more.',
    }
  }

  return {
    ok: true,
    paymentId: row.id,
    reference,
    alreadyPaid: false,
  }
}
