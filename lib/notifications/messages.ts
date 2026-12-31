// The text of every SMS and the phone number format the SMS provider needs.

import { formatDateTime } from '@/lib/format'

export type NotificationKind =
  | 'new_request'
  | 'new_offer'
  | 'accepted'
  | 'declined'
  | 'payment_received'
  | 'arrived'
  | 'deadline_reminder'
  | 'payout_approved'
  | 'refund_approved'
  | 'problem_reported'

export type NotificationDetails = {
  kind: NotificationKind
  origin: string
  destination: string
  auto_approve_at: string | null
}

// One SMS holds 160 plain characters. A naira sign, a curly quote or one of
// ; // ^ { } \ [ ~ ] | ' cuts that to 70, so the texts do without them.
export function buildMessage(details: NotificationDetails): string {
  const route = `${details.origin} to ${details.destination}`
  const deadline = details.auto_approve_at
    ? formatDateTime(details.auto_approve_at)
    : null

  return `Naija Freight: ${sentence(details.kind, route, deadline)}`
}

function sentence(
  kind: NotificationKind,
  route: string,
  deadline: string | null,
): string {
  switch (kind) {
    case 'new_request':
      return `a farmer wants your truck for a load, ${route}. Open the app to answer.`
    case 'new_offer':
      return `a driver offered to carry your load, ${route}. Open the app to answer.`
    case 'accepted':
      return `accepted! Your load ${route} is booked. Open the app for the next step.`
    case 'declined':
      return `your request for ${route} was declined. Open the app to find another match.`
    case 'payment_received':
      return `the farmer paid for ${route}. The money is held. You can pick up the load.`
    case 'arrived':
      return deadline
        ? `your load ${route} arrived. Confirm it or report a problem before ${deadline}.`
        : `your load ${route} arrived. Open the app to confirm it or report a problem.`
    case 'deadline_reminder':
      return `last day to report a problem with ${route}. Payout is automatic on ${deadline ?? 'the deadline'}.`
    case 'payout_approved':
      return `your payout for ${route} is approved. We will send the money separately.`
    case 'refund_approved':
      return `your refund for ${route} is approved. We will send the money separately.`
    case 'problem_reported':
      return `the farmer reported a problem with ${route}. The payment is on hold for review.`
  }
}

// A Nigerian mobile number as 234 and ten digits, or null when it is not one.
// Only those are texted, so a foreign number can never run up the bill.
export function toNigerianMobile(phone: string | null): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  const local = digits
    .replace(/^00/, '')
    .replace(/^234/, '')
    .replace(/^0/, '')

  if (!/^[789][01]\d{8}$/.test(local)) return null

  // The numbers of the demo accounts (scripts/seed-demo.ts) are not real.
  if (local.startsWith('80000000')) return null

  return `234${local}`
}
