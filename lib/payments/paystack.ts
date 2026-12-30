// Paystack helpers: naira to kobo, transaction initialize and verify, and webhook signature checking.

import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

const PAYSTACK_BASE_URL = 'https://api.paystack.co'

export const PAYSTACK_CURRENCY = 'NGN'

// The transaction details Paystack reports for a reference.
export type PaystackTransaction = {
  id?: number | string
  status?: string
  reference?: string
  amount?: number
  currency?: string
  paid_at?: string | null
  transaction_id?: number | string
  authorization_url?: string
  access_code?: string
  email?: string
  metadata?: unknown
}

export type PaystackInitializeInput = {
  email: string
  amountKobo: number
  reference: string
  callbackUrl: string
  metadata?: Record<string, unknown>
}

export type PaystackInitializeResult = {
  status: boolean
  message?: string
  data?: {
    authorization_url?: string
    access_code?: string
    reference?: string
    amount?: number
  }
}

export type PaystackVerifyResult = {
  status: boolean
  message?: string
  data?: PaystackTransaction
}

// The secret key is read on every call so a test can swap it, and it is never
// written to a log or returned to the browser.
function getSecretKey(): string {
  const secretKey = process.env.PAYSTACK_SECRET_KEY

  if (!secretKey) {
    throw new Error(
      'PAYSTACK_SECRET_KEY is not set. Add it to .env.local to enable payments.',
    )
  }

  return secretKey
}

// Naira to kobo, the unit Paystack charges in. Amounts with decimals are
// rounded to the nearest kobo, and anything that is not a usable amount is
// rejected rather than silently turned into a wrong price.
export function toKobo(naira: number | string): number {
  const value = typeof naira === 'string' ? Number(naira) : naira

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('The amount must be a number.')
  }

  if (value <= 0) {
    throw new Error('The amount must be more than zero.')
  }

  // The amount is rounded to two decimals first, so the multiply cannot drift
  // by a kobo because of the way a fraction is held in a float.
  return Math.round(Number(value.toFixed(2)) * 100)
}

// Starts a Paystack transaction and returns the details the farmer is sent to.
export async function initializeTransaction(
  input: PaystackInitializeInput,
): Promise<PaystackInitializeResult> {
  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: PAYSTACK_CURRENCY,
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata,
    }),
  })

  const result = (await response.json()) as PaystackInitializeResult

  if (!response.ok || !result.status) {
    throw new Error(
      result.message ?? 'Paystack could not start the transaction. Please try again.',
    )
  }

  return result
}

// Asks Paystack whether the transaction behind a reference really succeeded.
// This is the authority on a payment, not anything the browser says.
export async function verifyTransaction(
  reference: string,
): Promise<PaystackVerifyResult> {
  const response = await fetch(
    `${PAYSTACK_BASE_URL}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${getSecretKey()}`,
      },
    },
  )

  const result = (await response.json()) as PaystackVerifyResult

  if (!response.ok) {
    throw new Error(
      result.message ?? 'Paystack could not verify this transaction.',
    )
  }

  return result
}

// Checks the x-paystack-signature header against the raw request body. The
// signature is an HMAC SHA512 of the body, keyed with the secret key, and the
// comparison is timing safe so a wrong signature cannot be found one
// character at a time.
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
): boolean {
  if (!signatureHeader) return false

  const expected = createHmac('sha512', getSecretKey())
    .update(rawBody, 'utf8')
    .digest('hex')

  const provided = signatureHeader.trim().toLowerCase()

  // The signature is a hex digest, so anything else is refused before the
  // comparison. This also keeps the two buffers the same length.
  if (!/^[0-9a-f]{128}$/.test(provided)) return false

  const providedBuffer = Buffer.from(provided, 'hex')
  const expectedBuffer = Buffer.from(expected, 'hex')

  if (providedBuffer.length !== expectedBuffer.length) return false

  return timingSafeEqual(providedBuffer, expectedBuffer)
}
