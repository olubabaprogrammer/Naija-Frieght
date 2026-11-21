// Client buttons for accepting or declining a request on the truck owner's own trip.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { acceptMatch, declineMatch } from '@/lib/actions/matches'
import { formatNaira } from '@/lib/format'
import type { Quote } from '@/lib/pricing/share'

const initialState: ActionState = { error: null }

export function RequestActions({
  matchId,
  quote,
}: {
  matchId: string
  // The system quote of the request, when the trip has a full-truck price.
  // Then the price is not typed: it is worked out again on the server when
  // the request is accepted.
  quote?: Quote | null
}) {
  const [acceptState, acceptAction, acceptPending] = useActionState(
    acceptMatch,
    initialState,
  )
  const [declineState, declineAction, declinePending] = useActionState(
    declineMatch,
    initialState,
  )

  const error = acceptState.error ?? declineState.error
  const message = acceptState.message ?? declineState.message

  return (
    <div className="request-actions">
      <form action={acceptAction} className="row-form">
        <input type="hidden" name="match_id" value={matchId} />

        {quote ? (
          <>
            <span className="price-label">System price</span>
            <span className="price-quote__amount">
              {formatNaira(quote.quote)}
            </span>
          </>
        ) : (
          <>
            <label className="price-label" htmlFor={`price-${matchId}`}>
              Agree price (₦)
            </label>
            <input
              className="price-input"
              id={`price-${matchId}`}
              name="agreed_price"
              type="number"
              min={1}
              step={100}
              placeholder="50000"
            />
          </>
        )}

        <button
          className="button button--small"
          type="submit"
          disabled={acceptPending || declinePending}
        >
          {acceptPending ? 'Accepting...' : 'Accept'}
        </button>
      </form>

      <form action={declineAction} className="row-form">
        <input type="hidden" name="match_id" value={matchId} />
        <button
          className="button button--secondary button--small"
          type="submit"
          disabled={acceptPending || declinePending}
        >
          {declinePending ? 'Declining...' : 'Decline'}
        </button>
      </form>

      {error ? <span className="form-error">{error}</span> : null}
      {message ? <span className="form-success">{message}</span> : null}
    </div>
  )
}
