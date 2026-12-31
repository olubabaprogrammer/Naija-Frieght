// Paystack callback page: confirms a payment and tells the farmer what happened.

import Link from 'next/link'
import { FormMessage } from '@/app/components/form-message'
import { getCurrentProfile } from '@/lib/auth/session'
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import { markPaid } from '@/lib/payments/ledger'
import { verifyTransaction } from '@/lib/payments/paystack'

export const dynamic = 'force-dynamic'

type SearchParams = {
  reference?: string | string[]
  trxref?: string | string[]
}

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null
  return value ?? null
}

export default async function PaymentCallbackPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const reference =
    firstValue(params.reference) ?? firstValue(params.trxref) ?? null

  // The farmer who paid is the only one who may confirm this payment. The
  // webhook has no signed-in caller and confirms the payment on its own.
  const { user } = await getCurrentProfile()

  if (!reference) {
    return (
      <main className="page">
        <section className="section">
          <h1>Payment could not be confirmed</h1>

          <FormMessage kind="error">
            The payment link did not carry a reference, so there is nothing to
            confirm. If you were charged, please contact us with the details.
          </FormMessage>

          <Link className="button" href="/dashboard">
            Back to the dashboard
          </Link>
        </section>
      </main>
    )
  }

  let outcome: {
    ok: boolean
    title: string
    message: string
  }

  try {
    // Paystack is the authority on whether the money arrived, not the
    // reference in the query string.
    const verification = await verifyTransaction(reference)

    if (!verification.status || verification.data?.status !== 'success') {
      outcome = {
        ok: false,
        title: 'Payment not completed',
        message:
          'Paystack has not confirmed this payment yet. If you have just paid, it can take a moment to show up. If you closed the payment page, please try again.',
      }
    } else {
      const result = await markPaid(reference, verification.data, undefined, user?.id)

      if (result.duplicateCharge) {
        outcome = {
          ok: false,
          title: 'This load was already paid for',
          message:
            'This load had already been paid for, so you have been charged twice. Please contact us with the reference below so the second charge can be refunded.',
        }
      } else if (result.ok) {
        sendNotificationsAfterResponse()

        outcome = {
          ok: true,
          title: 'Payment received',
          message:
            'Payment received and held safely until delivery is confirmed.',
        }
      } else {
        // A payment that does not exist and a payment that belongs to
        // somebody else are reported the same way, so this page cannot be
        // used to find out which references are real.
        const isPrivate =
          result.error?.includes('does not belong to you') === true ||
          result.error?.includes('No payment was found') === true

        outcome = {
          ok: false,
          title: 'Payment could not be recorded',
          message: isPrivate
            ? 'We could not find a payment for this reference on your account. If you have just paid, please contact us with the details.'
            : (result.error ??
              'We could not record this payment. Please contact us with the reference so we can check it.'),
        }
      }
    }
  } catch (error) {
    outcome = {
      ok: false,
      title: 'Payment could not be checked',
      message:
        error instanceof Error
          ? error.message
          : 'We could not reach Paystack to check this payment.',
    }
  }

  return (
    <main className="page">
      <section className="section">
        <h1>{outcome.title}</h1>

        <FormMessage kind={outcome.ok ? 'success' : 'error'}>
          {outcome.message}
        </FormMessage>

        <p className="meta">Reference: {reference}</p>

        <Link className="button" href="/dashboard">
          Back to the dashboard
        </Link>
      </section>
    </main>
  )
}
