// Unit tests for the Paystack helpers: naira to kobo and the webhook signature check.

import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { createHmac } from 'node:crypto'
import { toKobo, verifyWebhookSignature } from './paystack'

// A made-up key. The real one only ever lives in .env.local.
const SECRET = 'test-secret-not-a-real-key'

function sign(body: string, secret = SECRET): string {
  return createHmac('sha512', secret).update(body, 'utf8').digest('hex')
}

describe('toKobo', () => {
  it('converts whole naira to kobo', () => {
    expect(toKobo(1000)).toBe(100000)
  })

  it('converts naira with decimals to kobo', () => {
    expect(toKobo(1500.5)).toBe(150050)
  })

  it('rounds a fraction of a naira to the nearest kobo', () => {
    expect(toKobo(10.01)).toBe(1001)
    expect(toKobo(0.07)).toBe(7)
  })

  it('converts a small amount', () => {
    expect(toKobo(1)).toBe(100)
  })

  it('rejects an amount of zero or less', () => {
    expect(() => toKobo(0)).toThrow()
    expect(() => toKobo(-500)).toThrow()
  })

  it('rejects an amount that is not a number', () => {
    expect(() => toKobo(Number.NaN)).toThrow()
    expect(() => toKobo(Number.POSITIVE_INFINITY)).toThrow()
  })
})

describe('verifyWebhookSignature', () => {
  beforeEach(() => {
    process.env.PAYSTACK_SECRET_KEY = SECRET
  })

  afterEach(() => {
    delete process.env.PAYSTACK_SECRET_KEY
  })

  it('accepts a signature made with the secret key', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 1 } })

    expect(verifyWebhookSignature(body, sign(body))).toBe(true)
  })

  it('rejects a body that was changed after it was signed', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 1 } })
    const tampered = JSON.stringify({ event: 'charge.success', data: { id: 2 } })

    expect(verifyWebhookSignature(tampered, sign(body))).toBe(false)
  })

  it('rejects a signature made with a different secret key', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 1 } })

    expect(
      verifyWebhookSignature(body, sign(body, 'another-secret-not-the-real-one')),
    ).toBe(false)
  })

  it('rejects a missing signature header', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 1 } })

    expect(verifyWebhookSignature(body, null)).toBe(false)
    expect(verifyWebhookSignature(body, undefined)).toBe(false)
    expect(verifyWebhookSignature(body, '')).toBe(false)
  })

  it('rejects a signature of the wrong length', () => {
    const body = JSON.stringify({ event: 'charge.success', data: { id: 1 } })

    expect(verifyWebhookSignature(body, 'abc123')).toBe(false)
  })
})
