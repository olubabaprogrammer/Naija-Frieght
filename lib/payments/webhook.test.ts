// Unit tests for the Paystack webhook: what it answers when an event cannot be handled.

import { beforeEach, describe, expect, it, vi } from 'vitest'

// The three things the webhook reaches out to are faked, so a test can make
// any one of them fail.
const mocks = vi.hoisted(() => ({
  verifyWebhookSignature: vi.fn<(body: string, signature: string | null) => boolean>(),
  markPaid: vi.fn<(reference: string, data: unknown) => Promise<unknown>>(),
  getAdminClient: vi.fn(),
}))

vi.mock('@/lib/payments/paystack', () => ({
  verifyWebhookSignature: mocks.verifyWebhookSignature,
}))

vi.mock('@/lib/payments/ledger', () => ({
  markPaid: mocks.markPaid,
}))

vi.mock('@/lib/notifications/send', () => ({
  sendNotificationsAfterResponse: vi.fn(),
}))

vi.mock('@/lib/supabase/admin', () => ({
  getAdminClient: mocks.getAdminClient,
}))

import { POST } from '@/app/api/paystack/webhook/route'

type FakeState = {
  upsertError: { message: string } | null
  updateError: { message: string } | null
  lookupError: { message: string } | null
  // The payment the reference belongs to. Null means the reference is
  // unknown, which is the case the webhook only warns about.
  knownPayment: { id: string; amount_kobo?: number } | null
  upserts: Array<{ table: string; row: Record<string, unknown> }>
  updates: Array<{ table: string; values: Record<string, unknown> }>
}

// A stand-in for the service-role client. The update chain is awaitable the
// same way the real one is.
function createFakeAdmin(state: FakeState) {
  return {
    from(table: string) {
      return {
        select: (columns: string) => {
          const chain = {
            eq: (column: string, value: unknown) => {
              void columns
              void column
              void value

              return {
                maybeSingle: async () => ({
                  data: state.knownPayment,
                  error: state.lookupError,
                }),
              }
            },
          }

          return chain
        },
        upsert: async (row: Record<string, unknown>) => {
          state.upserts.push({ table, row })

          return { data: null, error: state.upsertError }
        },
        update: (values: Record<string, unknown>) => {
          state.updates.push({ table, values })

          const chain = {
            eq: () => chain,
            then: (
              onFulfilled: (result: unknown) => unknown,
              onRejected?: (reason: unknown) => unknown,
            ) =>
              Promise.resolve({ data: null, error: state.updateError }).then(
                onFulfilled,
                onRejected,
              ),
          }

          return chain
        },
      }
    },
  }
}

const body = JSON.stringify({
  event: 'charge.success',
  data: {
    id: 302961,
    reference: 'naf-ref-1',
    status: 'success',
    amount: 150000,
    currency: 'NGN',
    transaction_id: 302961,
  },
})

function makeRequest(payload: string = body): Request {
  return new Request('http://localhost/api/paystack/webhook', {
    method: 'POST',
    body: payload,
    headers: {
      'Content-Type': 'application/json',
      'x-paystack-signature': 'a-signature',
    },
  })
}

describe('the Paystack webhook', () => {
  let state: FakeState
  let errorSpy: ReturnType<typeof vi.spyOn>
  let warnSpy: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.clearAllMocks()

    state = {
      upsertError: null,
      updateError: null,
      lookupError: null,
      knownPayment: { id: 'payment-1' },
      upserts: [],
      updates: [],
    }

    mocks.getAdminClient.mockReturnValue(createFakeAdmin(state))
    mocks.verifyWebhookSignature.mockReturnValue(true)
    mocks.markPaid.mockResolvedValue({ ok: true, alreadyPaid: false })

    errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('answers 200 when the event was handled', async () => {
    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ received: true })
    expect(mocks.markPaid).toHaveBeenCalledWith(
      'naf-ref-1',
      expect.objectContaining({ amount: 150000 }),
    )
  })

  it('answers 401 when the signature is not valid', async () => {
    mocks.verifyWebhookSignature.mockReturnValue(false)

    const response = await POST(makeRequest())

    expect(response.status).toBe(401)
    expect(mocks.markPaid).not.toHaveBeenCalled()
  })

  it('answers 500 and logs when the payment could not be marked as paid', async () => {
    mocks.markPaid.mockResolvedValue({
      ok: false,
      error: 'The amount Paystack confirmed does not match the amount due.',
    })

    const response = await POST(makeRequest())

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      received: false,
      error: 'The payment could not be marked as paid.',
    })
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Could not mark the payment naf-ref-1 as paid'),
    )
  })

  it('answers 500 and logs when marking the payment as paid throws', async () => {
    mocks.markPaid.mockRejectedValue(new Error('the database is not reachable'))

    const response = await POST(makeRequest())

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      received: false,
      error: 'The event could not be handled.',
    })
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('the database is not reachable'),
    )
  })

  it('answers 500 and logs when the event could not be stored', async () => {
    state.upsertError = { message: 'the database is not reachable' }

    const response = await POST(makeRequest())

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      received: false,
      error: 'The event could not be stored.',
    })
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Could not store the Paystack event charge.success'),
    )
    // The payment is not touched when the event was never written down.
    expect(mocks.markPaid).not.toHaveBeenCalled()
  })

  it('answers 500 and logs when the payment could not be updated', async () => {
    mocks.markPaid.mockResolvedValue({ ok: true, alreadyPaid: true })

    const failed = JSON.stringify({
      event: 'charge.failed',
      data: { id: 302961, reference: 'naf-ref-1', status: 'failed' },
    })

    state.updateError = { message: 'the database is not reachable' }

    const response = await POST(makeRequest(failed))

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      received: false,
      error: 'The payment could not be updated.',
    })
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Could not mark the payment naf-ref-1 as failed'),
    )
  })

  it.each([
    { transaction_reference: 'naf-ref-1', amount: '150000' },
    { transaction: { reference: 'naf-ref-1' }, deducted_amount: 150000 },
  ])('records a full refund from %j', async (data) => {
    state.knownPayment = { id: 'payment-1', amount_kobo: 150000 }

    const response = await POST(
      makeRequest(JSON.stringify({ event: 'refund.processed', data })),
    )

    expect(response.status).toBe(200)
    expect(state.updates).toEqual([
      {
        table: 'payments',
        values: { status: 'failed', payout_status: 'refunded' },
      },
    ])
  })

  it('leaves the payment as it is after a partial refund', async () => {
    state.knownPayment = { id: 'payment-1', amount_kobo: 150000 }

    const response = await POST(
      makeRequest(
        JSON.stringify({
          event: 'refund.processed',
          data: { transaction_reference: 'naf-ref-1', amount: '50000' },
        }),
      ),
    )

    expect(response.status).toBe(200)
    expect(state.updates).toHaveLength(0)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('50000'))
  })

  it('answers 200 for a duplicate event that was handled already', async () => {
    // A duplicate is not an error: the event is left as it is and the
    // payment is already paid.
    mocks.markPaid.mockResolvedValue({ ok: true, alreadyPaid: true })

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({ received: true })
  })

  it('answers 200 and warns when the reference is not one of our payments', async () => {
    // Paystack sends events for payments that were made in another project
    // or that were cancelled before the checkout. There is nothing to settle
    // for them, so they are acknowledged instead of retried for ever.
    state.knownPayment = null

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      received: true,
      ignored: true,
    })
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('unknown reference naf-ref-1'),
    )
    // The payment is not touched when there is nothing to settle.
    expect(mocks.markPaid).not.toHaveBeenCalled()
    expect(state.updates).toHaveLength(0)
    // The event is still kept in the audit log.
    expect(state.upserts).toHaveLength(1)
  })

  it('settles money paid through an older checkout and logs a double charge', async () => {
    state.knownPayment = null
    mocks.markPaid.mockResolvedValue({
      ok: true,
      alreadyPaid: true,
      duplicateCharge: true,
      reference: 'naf-3f2b8c1d4e5f-newer-bbbbbb',
    })

    const reference = 'naf-3f2b8c1d4e5f-older-aaaaaa'
    const response = await POST(
      makeRequest(
        JSON.stringify({
          event: 'charge.success',
          data: {
            reference,
            status: 'success',
            metadata: { match_id: '3f2b8c1d-4e5f-4a6b-8c7d-9e0f1a2b3c4d' },
          },
        }),
      ),
    )

    expect(response.status).toBe(200)
    expect(mocks.markPaid).toHaveBeenCalledWith(reference, expect.anything())
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('charged twice'),
    )
  })

  it('answers 200 and warns when the ledger reports the payment as unknown', async () => {
    // The payment may disappear between the lookup and the settle, so the
    // ledger has its own answer for it.
    state.knownPayment = { id: 'payment-1' }
    mocks.markPaid.mockResolvedValue({
      ok: false,
      notFound: true,
      error: 'No payment was found for the reference naf-ref-1.',
    })

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      received: true,
      ignored: true,
    })
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('unknown reference naf-ref-1'),
    )
  })

  it('answers 500 and logs when the payment lookup fails', async () => {
    // A failure of the database is a real processing failure, so Paystack
    // has to send the event again.
    state.lookupError = { message: 'the database is not reachable' }

    const response = await POST(makeRequest())

    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({
      received: false,
      error: 'The event could not be handled.',
    })
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('Could not look the payment naf-ref-1 up'),
    )
    expect(mocks.markPaid).not.toHaveBeenCalled()
  })
})
