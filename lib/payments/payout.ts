// The words for the payout state of a payment, the same on every page.

// A decision to pay out or refund is only written down in the database: a
// person still has to move the money. So the labels say "approved", and only
// a refund that Paystack itself confirmed (the webhook then sets the status
// to 'failed') is called refunded.
export function payoutLabel(
  payment: { status: string; payout_status: string } | null | undefined,
): string {
  if (!payment) return 'Waiting for payment'

  if (payment.payout_status === 'disputed') return 'Under review'
  if (payment.payout_status === 'released') return 'Payout approved'
  if (payment.payout_status === 'refunded') {
    return payment.status === 'failed' ? 'Refunded' : 'Refund approved'
  }

  return payment.status === 'paid' ? 'Payment held' : 'Waiting for payment'
}
