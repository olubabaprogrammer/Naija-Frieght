// Client button the farmer presses to confirm the delivery and release the payment.

'use client'

import { useActionState, useState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { confirmDelivery } from '@/lib/actions/shipments'
import { formatNaira } from '@/lib/format'

const initialState: ActionState = { error: null }

export function ConfirmDeliveryButton({
  matchId,
  amount,
}: {
  matchId: string
  amount: number | null
}) {
  const [state, formAction, pending] = useActionState(
    confirmDelivery,
    initialState,
  )
  const [asking, setAsking] = useState(false)

  if (!asking) {
    return (
      <div className="shipment-action">
        <button
          className="button"
          type="button"
          onClick={() => setAsking(true)}
        >
          Confirm delivery and approve payout
        </button>
      </div>
    )
  }

  return (
    <form action={formAction} className="shipment-action">
      <input type="hidden" name="match_id" value={matchId} />

      <p className="meta">
        {amount
          ? `This approves the payout of ${formatNaira(amount)} to the truck owner.`
          : 'This approves the payout to the truck owner.'}{' '}
        It cannot be undone.
      </p>

      <div className="row-form">
        <button
          className="button"
          type="submit"
          disabled={pending}
        >
          {pending ? 'Confirming...' : 'Yes, the load arrived'}
        </button>

        <button
          className="button button--secondary"
          type="button"
          onClick={() => setAsking(false)}
          disabled={pending}
        >
          Not yet
        </button>
      </div>

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}
    </form>
  )
}
