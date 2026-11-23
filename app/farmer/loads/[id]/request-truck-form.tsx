// Client form for asking a truck owner to carry a load. When the truck has a
// full-truck price the price is not typed: the farmer sees the share of the
// price their load comes to and confirms it.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { requestMatch } from '@/lib/actions/matches'
import { MONEY_INPUT_PROPS } from '@/lib/forms/number-props'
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
            {...MONEY_INPUT_PROPS}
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

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}
    </form>
  )
}
