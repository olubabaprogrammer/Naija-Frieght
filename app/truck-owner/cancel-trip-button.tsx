// Client button that cancels one of the signed-in truck owner's trips.

'use client'

import { useActionState } from 'react'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { cancelTrip } from '@/lib/actions/trips'

const initialState: ActionState = { error: null }

export function CancelTripButton({ tripId }: { tripId: string }) {
  const [state, formAction, pending] = useActionState(cancelTrip, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="trip_id" value={tripId} />
      <button
        className="button button--secondary button--small"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Cancelling...' : 'Cancel trip'}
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
