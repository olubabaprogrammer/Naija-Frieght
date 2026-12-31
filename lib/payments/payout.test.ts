// Unit tests for the words of the payout state.

import { describe, expect, it } from 'vitest'
import { payoutLabel } from './payout'

describe('payoutLabel', () => {
  it.each([
    ['pending', 'held', 'Waiting for payment'],
    ['paid', 'held', 'Payment held'],
    ['paid', 'disputed', 'Under review'],
    ['paid', 'released', 'Payout approved'],
    ['paid', 'refunded', 'Refund approved'],
    ['failed', 'refunded', 'Refunded'],
  ])('describes %s and %s as "%s"', (status, payout_status, label) => {
    expect(payoutLabel({ status, payout_status })).toBe(label)
  })

  it('waits for the payment when there is none yet', () => {
    expect(payoutLabel(null)).toBe('Waiting for payment')
  })
})
