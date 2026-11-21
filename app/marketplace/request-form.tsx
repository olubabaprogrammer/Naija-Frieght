// Client form for asking a truck from the marketplace. The price is the
// system quote when the truck has one, otherwise the farmer types it.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { requestTruckForLoad } from '@/lib/actions/marketplace'
import { formatNaira } from '@/lib/format'
import type { Quote } from '@/lib/pricing/share'

const initialState: ActionState = { error: null }

export function MarketplaceRequestForm({
  loadId,
  tripId,
  quote,
}: {
  loadId: string
  tripId: string
  quote: Quote | null
}) {
  const [state, formAction, pending] = useActionState(
    requestTruckForLoad,
    initialState,
  )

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
          <label className="price-label" htmlFor={`marketplace-price-${tripId}`}>
            Your price (₦)
          </label>
          <input
            className="price-input"
            id={`marketplace-price-${tripId}`}
            name="offered_price"
            type="number"
            min={1}
            step={100}
            placeholder="50000"
          />
        </>
      )}

      <button className="button button--small" type="submit" disabled={pending}>
        {pending ? 'Sending...' : 'Request this truck'}
      </button>

      {state.error ? <span className="form-error">{state.error}</span> : null}
      {state.message ? (
        <span className="form-success">{state.message}</span>
      ) : null}
    </form>
  )
}
