// Client button that sends the farmer to Paystack to pay for a booked load.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { startPayment } from '@/lib/actions/payments'

const initialState: ActionState = { error: null }

export function PayNowButton({ matchId }: { matchId: string }) {
  const [state, formAction, pending] = useActionState(startPayment, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="match_id" value={matchId} />

      <button className="button button--small" type="submit" disabled={pending}>
        {pending ? 'Opening Paystack...' : 'Pay now'}
      </button>

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
    </form>
  )
}
