// Empties the SMS queue: takes the waiting notifications and sends them.

import 'server-only'

import { after } from 'next/server'
import {
  buildMessage,
  toNigerianMobile,
  type NotificationDetails,
} from '@/lib/notifications/messages'
import { getTermiiConfig, sendSms } from '@/lib/notifications/termii'
import { getAdminClient } from '@/lib/supabase/admin'

const BATCH_SIZE = 20
const MAX_ATTEMPTS = 3

type ClaimedNotification = NotificationDetails & {
  id: string
  attempts: number
  phone: string | null
}

export type SendResult = { sent: number; failed: number; skipped: number }

export async function sendPendingNotifications(): Promise<SendResult> {
  const result: SendResult = { sent: 0, failed: 0, skipped: 0 }
  const config = getTermiiConfig()

  if (!config) return result

  const admin = getAdminClient()
  const { data, error } = await admin.rpc('claim_notifications', {
    p_limit: BATCH_SIZE,
  })

  if (error) {
    throw new Error(`Could not read the notifications: ${error.message}`)
  }

  await Promise.all(
    ((data ?? []) as ClaimedNotification[]).map(async (notification) => {
      const outcome = await deliver(config, notification)
      result[outcome.count] += 1

      const { error: updateError } = await admin
        .from('notifications')
        .update(outcome.values)
        .eq('id', notification.id)

      if (updateError) {
        console.error(
          `Could not update the notification ${notification.id}: ${updateError.message}`,
        )
      }
    }),
  )

  return result
}

async function deliver(
  config: NonNullable<ReturnType<typeof getTermiiConfig>>,
  notification: ClaimedNotification,
): Promise<{ count: keyof SendResult; values: Record<string, unknown> }> {
  const phone = toNigerianMobile(notification.phone)

  if (!phone) {
    return {
      count: 'skipped',
      values: { status: 'skipped', error: 'Not a Nigerian mobile number.' },
    }
  }

  try {
    await sendSms(config, phone, buildMessage(notification))

    return {
      count: 'sent',
      values: { status: 'sent', sent_at: new Date().toISOString(), error: null },
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error'
    console.error(`Could not send the notification ${notification.id}: ${message}`)

    // It stays pending until the last try, so a later run takes it again.
    return {
      count: 'failed',
      values: {
        status: notification.attempts >= MAX_ATTEMPTS ? 'failed' : 'pending',
        error: message,
      },
    }
  }
}

// Sends the waiting messages once the response is out, so nobody waits for an
// SMS and a failed SMS never fails the action behind it.
export function sendNotificationsAfterResponse(): void {
  after(async () => {
    try {
      await sendPendingNotifications()
    } catch (error) {
      console.error(
        `Could not send the notifications: ${
          error instanceof Error ? error.message : 'unknown error'
        }`,
      )
    }
  })
}
