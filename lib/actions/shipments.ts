// Server actions for shipment tracking: moving a load forward, confirming the delivery and reporting a problem.

'use server'

import { revalidatePath } from 'next/cache'
import type { ActionState } from '@/lib/auth/types'
import { databaseErrorMessage } from '@/lib/actions/helpers'
import { requireProfile } from '@/lib/dashboard'
import { sendNotificationsAfterResponse } from '@/lib/notifications/send'
import { createClient } from '@/lib/supabase/server'
import { STAGE_LABELS, type ShipmentStage } from '@/lib/shipments/stages'

// The truck owner marks the load as picked up, in transit or arrived. The
// database decides whether the stage is the next one that is allowed.
export async function advanceShipment(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('truck_owner')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  const stage = String(formData.get('stage') ?? '').trim()
  const note = String(formData.get('note') ?? '').trim()

  if (!matchId) {
    return { error: 'No shipment was selected.' }
  }

  if (!stage) {
    return { error: 'No stage was selected.' }
  }

  const { error } = await supabase.rpc('advance_shipment', {
    p_match_id: matchId,
    p_stage: stage,
    p_note: note || null,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'shipment_events',
        action: 'advance',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath(`/shipments/${matchId}`)
  revalidatePath('/farmer')
  revalidatePath('/farmer/shipments')
  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/shipments')
  revalidatePath('/truck-owner/trips')

  return {
    error: null,
    message: `The load is now ${(STAGE_LABELS[stage as ShipmentStage] ?? stage).toLowerCase()}.`,
  }
}

// The farmer confirms that the load arrived. The money is released to the
// truck owner in the same transaction as the delivery event.
export async function confirmDelivery(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('farmer')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()

  if (!matchId) {
    return { error: 'No shipment was selected.' }
  }

  const { error } = await supabase.rpc('confirm_delivery', {
    p_match_id: matchId,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'payments',
        action: 'release',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath(`/shipments/${matchId}`)
  revalidatePath('/farmer')
  revalidatePath('/farmer/shipments')
  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/shipments')
  revalidatePath('/truck-owner/trips')

  return {
    error: null,
    message: 'Delivery confirmed. The payout to the truck owner is approved.',
  }
}

// The farmer reports that something went wrong on the way. The money is then
// disputed and the shipment stops until the problem is sorted out.
export async function reportProblem(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireProfile('farmer')
  const supabase = await createClient()

  const matchId = String(formData.get('match_id') ?? '').trim()
  const note = String(formData.get('note') ?? '').trim()

  if (!matchId) {
    return { error: 'No shipment was selected.' }
  }

  if (!note) {
    return { error: 'Please describe the problem before sending it.' }
  }

  const { error } = await supabase.rpc('report_problem', {
    p_match_id: matchId,
    p_note: note,
  })

  if (error) {
    return {
      error: databaseErrorMessage(error, {
        table: 'shipment_events',
        action: 'report a problem on',
      }),
    }
  }

  sendNotificationsAfterResponse()
  revalidatePath(`/shipments/${matchId}`)
  revalidatePath('/farmer')
  revalidatePath('/farmer/shipments')
  revalidatePath('/truck-owner')
  revalidatePath('/truck-owner/shipments')
  revalidatePath('/truck-owner/trips')

  return {
    error: null,
    message: 'The problem was reported. The payment is on hold until it is reviewed.',
  }
}
