// Client form for asking a truck owner to carry a load. When the truck has a
// full-truck price the price is not typed: the farmer sees the share of the
// price their load comes to and confirms it.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { requestMatch } from '@/lib/actions/matches'
import { formatNaira } from '@/lib/format'
import type { Quote } from '@/lib/pricing/share'

const initialState: ActionState = { error: null }

export function RequestTruckForm({
  loadId,
  tripId,
  quote,
}: {
  loadId: string
  tripId: string
  // The share of the full-truck price this load would pay, when the trip has
  // a full-truck price.
  quote?: Quote | null
}) {
  const [state, formAction, pending] = useActionState(requestMatch, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="load_id" value={loadId} />
      <input type="hidden" name="trip_id" value={tripId} />

      {quote ? (
        <>
          <span className="price-label">Your share</span>
          <span className="price-quote__amount">{formatNaira(quote.quote)}</span>
        </>
      ) : (
        <>
          <label className="price-label" htmlFor={`price-${tripId}`}>
            Price (₦)
          </label>
          <input
            className="price-input"
            id={`price-${tripId}`}
            name="offered_price"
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
        disabled={pending}
      >
        {pending
          ? 'Sending...'
          : quote
            ? `Request at ${formatNaira(quote.quote)}`
            : 'Request this truck'}
      </button>

      {state.error ? <span className="form-error">{state.error}</span> : null}
      {state.message ? (
        <span className="form-success">{state.message}</span>
      ) : null}
    </form>
  )
}
