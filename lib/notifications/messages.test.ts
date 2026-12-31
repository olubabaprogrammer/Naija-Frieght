// Unit tests for the SMS texts and the phone numbers they go to.

import { describe, expect, it } from 'vitest'
import { NIGERIAN_STATES } from '@/lib/constants'
import {
  buildMessage,
  toNigerianMobile,
  type NotificationKind,
} from './messages'

const KINDS: NotificationKind[] = [
  'new_request',
  'new_offer',
  'accepted',
  'declined',
  'payment_received',
  'arrived',
  'deadline_reminder',
  'payout_approved',
  'refund_approved',
  'problem_reported',
]

describe('buildMessage', () => {
  const longest = [...NIGERIAN_STATES].sort((a, b) => b.length - a.length)

  it.each(KINDS)('fits "%s" in one plain SMS on the longest route', (kind) => {
    const text = buildMessage({
      kind,
      origin: longest[0],
      destination: longest[1],
      auto_approve_at: '2026-12-30T23:30:00Z',
    })

    expect(text.length).toBeLessThanOrEqual(160)
    expect(text).toMatch(/^[A-Za-z0-9 .,:!-]+$/)
    expect(text).toContain(`${longest[0]} to ${longest[1]}`)
  })

  it('names the deadline in Nigerian time', () => {
    const text = buildMessage({
      kind: 'arrived',
      origin: 'Kano',
      destination: 'Lagos',
      auto_approve_at: '2026-12-30T23:30:00Z',
    })

    expect(text).toContain('31 Dec 2026, 00:30')
  })
})

describe('toNigerianMobile', () => {
  it.each([
    '08031234567',
    '+234 803 123 4567',
    '2348031234567',
    '+234 (0) 803-123-4567',
    '8031234567',
  ])('reads %s', (phone) => {
    expect(toNigerianMobile(phone)).toBe('2348031234567')
  })

  it.each([null, '', '12345', '+447911123456', '+2348000000001'])(
    'does not text %s',
    (phone) => {
      expect(toNigerianMobile(phone)).toBeNull()
    },
  )
})
