// Unit tests for the payment references: building one and finding the match behind a transaction.

import { describe, expect, it } from 'vitest'
import { buildReference, matchIdFromTransaction } from './reference'

const matchId = '3f2b8c1d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'

describe('payment references', () => {
  it('finds the match of a reference it built', () => {
    const reference = buildReference(matchId)

    expect(reference).toMatch(/^[a-z0-9-]+$/)
    expect(matchIdFromTransaction(reference, { match_id: matchId })).toBe(matchId)
    expect(
      matchIdFromTransaction(reference, JSON.stringify({ match_id: matchId })),
    ).toBe(matchId)
  })

  it('refuses a reference that belongs to another match', () => {
    const other = buildReference('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')

    expect(matchIdFromTransaction(other, { match_id: matchId })).toBeNull()
  })

  it.each([undefined, null, '', 'not json', 0, {}, { match_id: 'abc' }])(
    'finds no match in the metadata %j',
    (metadata) => {
      expect(matchIdFromTransaction(buildReference(matchId), metadata)).toBeNull()
    },
  )
})
