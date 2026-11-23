// Client form for asking a truck from the marketplace. The price is the
// system quote when the truck has one, otherwise the farmer types it.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { requestTruckForLoad } from '@/lib/actions/marketplace'
import { MONEY_INPUT_PROPS } from '@/lib/forms/number-props'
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
            {...MONEY_INPUT_PROPS}
            placeholder="50000"
          />
        </>
      )}

      <button className="button button--small" type="submit" disabled={pending}>
        {pending ? 'Sending...' : 'Request this truck'}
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
