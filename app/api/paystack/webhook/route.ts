// Paystack webhook: records every event Paystack sends and marks payments as paid.

import { NextResponse } from 'next/server'
import { createHash } from 'node:crypto'
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import { markPaid } from '@/lib/payments/ledger'
import { verifyWebhookSignature } from '@/lib/payments/paystack'
import { matchIdFromTransaction } from '@/lib/payments/reference'
import { getAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

type PaystackEvent = {
  event?: string
  data?: {
    id?: number | string
    reference?: string
    status?: string
    amount?: number
    currency?: string
    transaction_id?: number | string
    paid_at?: string | null
    metadata?: unknown
    // Only on the refund events.
    transaction_reference?: string
    transaction?: { reference?: string }
    deducted_amount?: number | string
  }
}

// A refund event names the payment it is about in its own field. The samples
// of the refund events disagree on which one, so both are read.
function paymentReference(event: PaystackEvent): string | null {
  return (
    event.data?.reference ??
    event.data?.transaction_reference ??
    event.data?.transaction?.reference ??
    null
  )
}

export async function POST(request: Request) {
  // The signature is made over the raw body, so it has to be read as text
  // and never parsed first.
  const rawBody = await request.text()
  const signature = request.headers.get('x-paystack-signature')

  let isValidSignature = false
  try {
    isValidSignature = verifyWebhookSignature(rawBody, signature)
  } catch {
    isValidSignature = false
  }

  if (!isValidSignature) {
    return NextResponse.json(
      { error: 'The signature of this event could not be verified.' },
      { status: 401 },
    )
  }

  let event: PaystackEvent
  try {
    event = JSON.parse(rawBody) as PaystackEvent
  } catch {
    return NextResponse.json(
      { error: 'This event is not valid JSON.' },
      { status: 400 },
    )
  }

  const eventType = event.event ?? 'unknown'
  const reference = paymentReference(event)

  // The event id is what makes the webhook idempotent: Paystack may send the
  // same event more than once, and it is only ever stored once. The event
  // type is part of it, so a failure and a success for the same transaction
  // are both kept, and the body is part of it too, so two different events
  // for the same reference never collapse into one.
  const eventId = `${eventType}:${String(
    event.data?.id ?? reference ?? 'none',
  )}:${createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`

  try {
    const admin = getAdminClient()

    // Only the details that are needed to settle the payment are kept, so
    // the name, the e-mail address and the phone number of the farmer are
    // not stored.
    const safePayload = {
      event: eventType,
      reference,
      amount: event.data?.amount ?? event.data?.deducted_amount ?? null,
      currency: event.data?.currency ?? null,
      status: event.data?.status ?? null,
      paid_at: event.data?.paid_at ?? null,
    }

    // A duplicate event is not an error: it has already been handled, so the
    // event is simply left as it is.
    const { error: eventError } = await admin.from('payment_events').upsert(
      {
        reference,
        event_type: eventType,
        event_id: eventId,
        payload: safePayload as unknown as Record<string, unknown>,
      },
      { onConflict: 'event_id', ignoreDuplicates: true },
    )

    if (eventError) {
      // The event could not be written down, so it is not handled yet.
      console.error(
        `Could not store the Paystack event ${eventType} (${eventId}): ${eventError.message}`,
      )

      return NextResponse.json(
        { received: false, error: 'The event could not be stored.' },
        { status: 500 },
      )
    }

    // A signed event about a reference we know nothing about is not one of
    // ours to settle. The event itself is kept in payment_events, so the
    // audit log is complete, but there is no payment behind it: the event is
    // warned about and acknowledged with a 200, because a 500 would make
    // Paystack send it again and again for a payment that does not exist.
    let paidKobo: number | null = null

    if (reference) {
      const { data: knownPayment, error: lookupError } = await admin
        .from('payments')
        .select('id, amount_kobo')
        .eq('reference', reference)
        .maybeSingle()

      if (lookupError) {
        console.error(
          `Could not look the payment ${reference} up: ${lookupError.message}`,
        )

        return NextResponse.json(
          { received: false, error: 'The event could not be handled.' },
          { status: 500 },
        )
      }

      paidKobo = knownPayment ? Number(knownPayment.amount_kobo) : null

      // Money paid through an older checkout of a match carries a reference
      // that was replaced since, so the ledger looks it up by the match.
      const isOlderCheckout =
        eventType === 'charge.success' &&
        matchIdFromTransaction(reference, event.data?.metadata) !== null

      if (!knownPayment && !isOlderCheckout) {
        console.warn(
          `The Paystack event ${eventType} (${eventId}) is about the unknown reference ${reference}. It was stored, but there is no payment to settle.`,
        )

        return NextResponse.json({ received: true, ignored: true })
      }
    }

    if (eventType === 'charge.success') {
      if (!reference) {
        console.error(
          `The Paystack event ${eventType} (${eventId}) has no reference, so no payment could be found for it.`,
        )

        return NextResponse.json(
          { received: false, error: 'The event could not be handled.' },
          { status: 500 },
        )
      }

      // The payment has to be marked as paid, otherwise the farmer has paid
      // and the system still says the money is outstanding.
      const result = await markPaid(reference, event.data)

      if (!result.ok) {
        // A signed event about a reference we know nothing about is not one
        // of ours. It is written down in payment_events like every other
        // event, but there is nothing to settle, so it is only warned about
        // and acknowledged: a 500 would make Paystack send it again and again
        // for a payment that does not exist.
        if (result.notFound) {
          console.warn(
            `The Paystack event ${eventType} (${eventId}) is about the unknown reference ${reference}. It was stored, but there is no payment to settle.`,
          )

          return NextResponse.json({ received: true, ignored: true })
        }

        console.error(
          `Could not mark the payment ${reference} as paid: ${result.error}`,
        )

        return NextResponse.json(
          { received: false, error: 'The payment could not be marked as paid.' },
          { status: 500 },
        )
      }

      sendNotificationsAfterResponse()

      // A retry would not help here: somebody has to refund the second charge.
      if (result.duplicateCharge) {
        console.error(
          `The farmer was charged twice: ${reference} was paid, but the match was already paid with ${result.reference}. Refund ${reference} in Paystack.`,
        )
      }
    }

    if (reference) {
      if (eventType === 'charge.failed') {
        const { error: failedError } = await admin
          .from('payments')
          .update({ status: 'failed' })
          .eq('reference', reference)
          .eq('status', 'pending')

        if (failedError) {
          console.error(
            `Could not mark the payment ${reference} as failed: ${failedError.message}`,
          )

          return NextResponse.json(
            { received: false, error: 'The payment could not be updated.' },
            { status: 500 },
          )
        }
      }

      if (
        eventType === 'charge.refunded' ||
        eventType === 'refund.processed'
      ) {
        // Part of the money coming back does not make the payment refunded.
        const refundedKobo = Number(safePayload.amount)

        if (
          safePayload.amount !== null &&
          paidKobo !== null &&
          refundedKobo < paidKobo
        ) {
          console.warn(
            `Paystack refunded ${refundedKobo} of the ${paidKobo} kobo of ${reference}. The payment was left as it is.`,
          )

          return NextResponse.json({ received: true })
        }

        const { error: refundError } = await admin
          .from('payments')
          .update({ status: 'failed', payout_status: 'refunded' })
          .eq('reference', reference)

        if (refundError) {
          console.error(
            `Could not mark the payment ${reference} as refunded: ${refundError.message}`,
          )

          return NextResponse.json(
            { received: false, error: 'The payment could not be updated.' },
            { status: 500 },
          )
        }
      }
    }
  } catch (error) {
    console.error(
      `Could not handle the Paystack event ${eventType}: ${
        error instanceof Error ? error.message : 'unknown error'
      }`,
    )

    // The event was not handled, so Paystack is asked to send it again.
    return NextResponse.json(
      { received: false, error: 'The event could not be handled.' },
      { status: 500 },
    )
  }

  // The event was handled, or it was a duplicate of one that was handled
  // already, so Paystack does not need to send it again.
  return NextResponse.json({ received: true })
}
