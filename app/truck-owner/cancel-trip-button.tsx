// Client button that cancels one of the signed-in truck owner's trips.

'use client'

import { useActionState } from 'react'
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
      {state.error ? <span className="form-error">{state.error}</span> : null}
      {state.message ? <span className="form-success">{state.message}</span> : null}
    </form>
  )
}
