// Reads the payment rows the signed-in farmer or truck owner is allowed to see.

import { createClient } from '@/lib/supabase/server'
import { databaseErrorMessage } from '@/lib/actions/helpers'

export type Payment = {
  id: string
  match_id: string
  amount_kobo: number
  currency: string
  reference: string
  status: string
  payout_status: string
  paid_at: string | null
}

type PaymentRow = {
  id: string
  match_id: string
  amount_kobo: number
  currency: string
  reference: string
  status: string
  payout_status: string
  paid_at: string | null
}

// The payments of the given matches. The row level security of the payments
// table decides what comes back: the farmer who paid sees their own payments,
// the truck owner sees the payments for the matches on their own trips.
export async function getPaymentsForMatches(
  matchIds: string[],
): Promise<{ data: Payment[]; error: string | null }> {
  if (matchIds.length === 0) {
    return { data: [], error: null }
  }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, match_id, amount_kobo, currency, reference, status, payout_status, paid_at',
    )
    .in('match_id', matchIds)

  if (error) {
    return {
      data: [],
      error: databaseErrorMessage(error, {
        table: 'payments',
        action: 'read',
      }),
    }
  }

  return { data: (data ?? []) as unknown as Payment[], error: null }
}
