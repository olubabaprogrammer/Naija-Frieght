// Sends the waiting SMS messages. A scheduler calls it, for the reminders, the automatic payouts and the retries.

import { createHash, timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { sendPendingNotifications } from '@/lib/notifications/send'

export const dynamic = 'force-dynamic'

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET

  if (!secret) return false

  // Hashing makes both sides the same length for the timing safe comparison.
  const digest = (value: string) => createHash('sha256').update(value).digest()

  return timingSafeEqual(
    digest(request.headers.get('authorization') ?? ''),
    digest(`Bearer ${secret}`),
  )
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: 'Not allowed.' }, { status: 401 })
  }

  try {
    return NextResponse.json(await sendPendingNotifications())
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'unknown error')

    return NextResponse.json(
      { error: 'The notifications could not be sent.' },
      { status: 500 },
    )
  }
}
