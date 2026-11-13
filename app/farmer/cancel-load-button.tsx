// Client button that cancels one of the signed-in farmer's loads.

'use client'

import { useActionState } from 'react'
import type { ActionState } from '@/lib/auth/types'
import { cancelLoad } from '@/lib/actions/loads'

const initialState: ActionState = { error: null }

export function CancelLoadButton({ loadId }: { loadId: string }) {
  const [state, formAction, pending] = useActionState(cancelLoad, initialState)

  return (
    <form action={formAction} className="row-form">
      <input type="hidden" name="load_id" value={loadId} />
      <button
        className="button button--secondary button--small"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Cancelling...' : 'Cancel load'}
      </button>
      {state.error ? <span className="form-error">{state.error}</span> : null}
      {state.message ? <span className="form-success">{state.message}</span> : null}
    </form>
  )
}
