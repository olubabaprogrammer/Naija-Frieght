// Server actions of the admin area: resolving a disputed payment.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { requireAdmin } from '@/lib/admin/access'
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import { createClient } from '@/lib/supabase/server'

// An admin resolves a disputed payment: the money is released to the truck
// owner or refunded to the farmer. The database does the work in one
// transaction and writes the decision to the log.
export async function resolveDispute(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin()
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  const decision = String(formData.get('decision') ?? '').trim().toLowerCase()
  const note = String(formData.get('note') ?? '').trim()

  if (!matchId) {
    return { error: 'No shipment was selected.' }
  }

  if (decision !== 'release' && decision !== 'refund') {
    return {
      error: 'Choose whether to release the payment to the truck owner or to refund the farmer.',
    }
  }

  if (!note) {
    return { error: 'Please write a short note about the decision.' }
  }

  const { error } = await supabase.rpc('resolve_dispute', {
    p_match_id: matchId,
    p_decision: decision,
    p_note: note,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'payments',
        action: 'resolve the dispute on',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath('/admin')
  revalidatePath('/admin/shipments')
  revalidatePath(`/admin/shipments/${matchId}`)
  revalidatePath('/admin/disputes')
  revalidatePath('/admin/log')

  return {
    error: null,
    message:
      decision === 'release'
        ? 'The payout is approved. No money has moved yet: pay the truck owner yourself.'
        : 'The refund is approved. No money has moved yet: refund the farmer in Paystack.',
  }
}
