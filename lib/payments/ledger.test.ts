// Unit tests for the payment ledger: markPaid with a fake database.

import { describe, expect, it, beforeEach } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { markPaid } from './ledger'

type FakeRow = {
  id: string
  status: string
  amount_kobo: number
  currency: string
  reference: string
  payer_id: string
  match_id: string
  payout_status: string
}

type FakeState = {
  row: FakeRow | null
  updates: Array<Record<string, unknown>>
}

// A stand-in for the Supabase client. The update only touches the row when
// the filters match, which is how the real client behaves, so a second write
// to an already paid row changes nothing.
function createFakeClient(state: FakeState): SupabaseClient {
  const builder = {
    select() {
      return builder
    },
    update(values: Record<string, unknown>) {
      const filters: Array<(row: FakeRow) => boolean> = []
      const chain = {
        eq(column: keyof FakeRow, value: unknown) {
          filters.push((row) => row[column] === value)
          return chain
        },
        in(column: keyof FakeRow, values: unknown[]) {
          filters.push((row) => values.includes(row[column]))
          return chain
        },
        async select() {
          const row = state.row

          if (!row || !filters.every((matches) => matches(row))) {
            return { data: [], error: null }
          }

          state.updates.push(values)
          state.row = { ...row, ...values } as FakeRow

          return { data: [{ id: row.id }], error: null }
        },
      }

      return chain
    },
    eq(column: keyof FakeRow, value: unknown) {
      return {
        async maybeSingle() {
          const row = state.row?.[column] === value ? state.row : null

          return { data: row, error: null }
        },
      }
    },
  }

  return {
    from() {
      return builder
    },
  } as unknown as SupabaseClient
}

const matchId = '3f2b8c1d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const olderReference = 'naf-3f2b8c1d4e5f-older-aaaaaa'
const newerReference = 'naf-3f2b8c1d4e5f-newer-bbbbbb'

const pendingPayment: FakeRow = {
  id: 'payment-1',
  status: 'pending',
  amount_kobo: 150000,
  currency: 'NGN',
  reference: 'naf-ref-1',
  payer_id: 'farmer-1',
  match_id: matchId,
  payout_status: 'held',
}

const successData = {
  status: 'success',
  amount: 150000,
  currency: 'NGN',
  reference: 'naf-ref-1',
  transaction_id: 302961,
}

describe('markPaid', () => {
  let state: FakeState

  beforeEach(() => {
    state = {
      row: { ...pendingPayment },
      updates: [],
    }
  })

  it('marks a pending payment as paid when Paystack confirms it', async () => {
    const result = await markPaid(
      'naf-ref-1',
      successData,
      createFakeClient(state),
    )

    expect(result.ok).toBe(true)
    expect(result.alreadyPaid).toBe(false)
    expect(state.updates).toHaveLength(1)
    expect(state.updates[0].status).toBe('paid')
    expect(state.updates[0].paid_at).toBeTruthy()
    expect(state.updates[0].paystack_transaction_id).toBe('302961')
  })

  it('rejects a payment when the amount does not match', async () => {
    const result = await markPaid(
      'naf-ref-1',
      { ...successData, amount: 999999 },
      createFakeClient(state),
    )

    expect(result.ok).toBe(false)
    expect(result.error).toContain('does not match')
    expect(state.updates).toHaveLength(0)
  })

  it('rejects a payment when the currency is not NGN', async () => {
    const result = await markPaid(
      'naf-ref-1',
      { ...successData, currency: 'USD' },
      createFakeClient(state),
    )

    expect(result.ok).toBe(false)
    expect(result.error).toContain('not NGN')
    expect(state.updates).toHaveLength(0)
  })

  it('rejects a payment when Paystack did not report a success', async () => {
    const result = await markPaid(
      'naf-ref-1',
      { ...successData, status: 'failed' },
      createFakeClient(state),
    )

    expect(result.ok).toBe(false)
    expect(state.updates).toHaveLength(0)
  })

  it('rejects a payment when there is no Paystack data at all', async () => {
    const result = await markPaid(
      'naf-ref-1',
      undefined,
      createFakeClient(state),
    )

    expect(result.ok).toBe(false)
    expect(state.updates).toHaveLength(0)
  })

  it('does nothing when the payment is already paid', async () => {
    state.row = { ...pendingPayment, status: 'paid' }

    const result = await markPaid(
      'naf-ref-1',
      successData,
      createFakeClient(state),
    )

    expect(result.ok).toBe(true)
    expect(result.alreadyPaid).toBe(true)
    expect(state.updates).toHaveLength(0)
  })

  it('changes nothing when it is called twice', async () => {
    const client = createFakeClient(state)

    const first = await markPaid('naf-ref-1', successData, client)
    const second = await markPaid('naf-ref-1', successData, client)

    expect(first.ok).toBe(true)
    expect(first.alreadyPaid).toBe(false)
    expect(second.ok).toBe(true)
    expect(second.alreadyPaid).toBe(true)

    // The payment was written once, and the second call did not write again.
    expect(state.updates).toHaveLength(1)
    expect(state.row?.status).toBe('paid')
  })

  it('reports a payment it cannot find', async () => {
    state.row = null

    const result = await markPaid(
      'naf-ref-1',
      successData,
      createFakeClient(state),
    )

    expect(result.ok).toBe(false)
    expect(result.error).toContain('No payment was found')
    expect(state.updates).toHaveLength(0)
  })

  it('refuses a signed-in user who did not pay', async () => {
    const result = await markPaid(
      'naf-ref-1',
      successData,
      createFakeClient(state),
      'someone-else',
    )

    expect(result.ok).toBe(false)
    expect(result.error).toContain('does not belong to you')
    expect(state.updates).toHaveLength(0)
  })

  it('records money paid through an older checkout of the same match', async () => {
    state.row = { ...pendingPayment, reference: newerReference }

    const result = await markPaid(
      olderReference,
      { ...successData, metadata: { match_id: matchId } },
      createFakeClient(state),
    )

    expect(result).toMatchObject({ ok: true, alreadyPaid: false })
    expect(state.row).toMatchObject({
      status: 'paid',
      reference: olderReference,
    })
  })

  it('still checks the amount and the payer of an older checkout', async () => {
    state.row = { ...pendingPayment, reference: newerReference }
    const data = { ...successData, metadata: { match_id: matchId } }
    const client = createFakeClient(state)

    const wrongAmount = await markPaid(olderReference, { ...data, amount: 1 }, client)
    const wrongPayer = await markPaid(olderReference, data, client, 'someone-else')

    expect(wrongAmount.error).toContain('does not match')
    expect(wrongPayer.error).toContain('does not belong to you')
    expect(state.updates).toHaveLength(0)
  })

  it('reports a second charge for a match that is already paid', async () => {
    state.row = { ...pendingPayment, status: 'paid', reference: olderReference }
    const data = { ...successData, metadata: { match_id: matchId } }
    const client = createFakeClient(state)

    const second = await markPaid(newerReference, data, client)
    const repeated = await markPaid(olderReference, data, client)

    expect(second).toMatchObject({
      ok: true,
      duplicateCharge: true,
      reference: olderReference,
    })
    expect(repeated).toMatchObject({ ok: true, duplicateCharge: false })
    expect(state.updates).toHaveLength(0)
  })

  it('records a success that follows a failed try', async () => {
    state.row = { ...pendingPayment, status: 'failed' }

    const result = await markPaid('naf-ref-1', successData, createFakeClient(state))

    expect(result.ok).toBe(true)
    expect(state.row?.status).toBe('paid')
  })

  it('never brings a refunded payment back', async () => {
    state.row = { ...pendingPayment, status: 'failed', payout_status: 'refunded' }

    const result = await markPaid('naf-ref-1', successData, createFakeClient(state))

    expect(result.ok).toBe(false)
    expect(state.updates).toHaveLength(0)
  })

  it('accepts the farmer who paid', async () => {
    const result = await markPaid(
      'naf-ref-1',
      successData,
      createFakeClient(state),
      'farmer-1',
    )

    expect(result.ok).toBe(true)
    expect(state.updates).toHaveLength(1)
  })
})
